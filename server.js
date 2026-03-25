// server.js
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { spawn } = require("child_process");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 5000;
const SECRET_KEY = "supersecretkey";

// MySQL connection
const db = mysql.createConnection({
  host: "127.0.0.1",
  user: "root",
  password: "",
  database: "codeeditor",
});

db.connect((err) => {
  if (err) console.error("❌ DB Connection Error:", err);
  else console.log("✅ MySQL Connected");
});

// Token verification middleware
function verifyToken(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) return res.status(403).json({ message: "Token required" });

  jwt.verify(token, SECRET_KEY, (err, decoded) => {
    if (err) return res.status(401).json({ message: "Invalid token" });
    req.user = decoded;
    next();
  });
}

// ----------------- Auth Routes -----------------
app.post("/register", async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password)
    return res.status(400).json({ message: "All fields are required" });

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const sql =
      "INSERT INTO users (username, email, password) VALUES (?, ?, ?)";
    db.query(sql, [username, email, hashedPassword], (err, result) => {
      if (err) {
        console.error("DB Insert Error:", err);
        return res.status(500).json({ message: "Registration failed" });
      }
      console.log("User inserted into DB:", result);
      res.json({ message: "Registration successful" });
    });
  } catch (error) {
    console.error("Hashing Error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

app.post("/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ message: "Email and password are required" });

  db.query(
    "SELECT * FROM users WHERE email = ?",
    [email],
    async (err, results) => {
      if (err) {
        console.error("DB Login Error:", err);
        return res.status(500).json({ message: "Login error" });
      }
      if (results.length === 0)
        return res.status(400).json({ message: "User not found" });

      const user = results[0];
      const match = await bcrypt.compare(password, user.password);
      if (!match) return res.status(400).json({ message: "Wrong password" });

      const token = jwt.sign({ id: user.id }, SECRET_KEY, { expiresIn: "1h" });
      res.json({ message: "Login successful", token });
    }
  );
});
process.env.PATH =
  "C:\\msys64\\ucrt64\\bin;" + "C:\\msys64\\usr\\bin;" + process.env.PATH;

const filesDir = path.join(__dirname, "files");
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir);
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const upload = multer({ dest: uploadDir });
app.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  res.json({ message: "File uploaded", filename: req.file.filename });
});

app.post("/save", (req, res) => {
  const { filename, code } = req.body;
  if (!filename || !code)
    return res.status(400).json({ error: "Missing filename or code" });
  fs.writeFileSync(path.join(filesDir, filename), code);
  res.json({ message: "File saved successfully" });
});

app.get("/files", (req, res) => {
  const files = fs.readdirSync(filesDir);
  res.json(files);
});

app.get("/files/:name", (req, res) => {
  const filePath = path.join(filesDir, req.params.name);
  if (!fs.existsSync(filePath))
    return res.status(404).json({ error: "File not found" });
  const code = fs.readFileSync(filePath, "utf8");
  res.json({ code });
});

app.delete("/delete/:name", (req, res) => {
  const filePath = path.join(filesDir, req.params.name);
  if (!fs.existsSync(filePath))
    return res.status(404).json({ error: "File not found" });
  fs.unlinkSync(filePath);
  res.json({ message: "File deleted" });
});

// ----------------- Code Runner -----------------
function runProgram(command, args, input, res, cleanup) {
  const run = spawn(command, args, {
    cwd: filesDir,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let output = "",
    error = "";

  run.stdout.on("data", (data) => (output += data.toString()));
  run.stderr.on("data", (data) => (error += data.toString()));

  if (input) run.stdin.write(input);
  run.stdin.end();

  run.on("close", () => {
    if (cleanup) cleanup();
    res.json({ output: output || error });
  });
}

app.post("/run", (req, res) => {
  const { code, language, input } = req.body;

  // C / C++
  if (language === "c" || language === "cpp") {
    const ext = language === "c" ? "c" : "cpp";
    const fileName = `temp_${Date.now()}.${ext}`;
    const exeName = `program_${Date.now()}.exe`;
    fs.writeFileSync(path.join(filesDir, fileName), code);
    const compiler = language === "c" ? "gcc" : "g++";
    const compile = spawn(compiler, [fileName, "-o", exeName], {
      cwd: filesDir,
    });
    let compileError = "";
    compile.stderr.on("data", (data) => (compileError += data.toString()));
    compile.on("close", (status) => {
      if (status !== 0) {
        try {
          fs.unlinkSync(path.join(filesDir, fileName));
        } catch {}
        return res.json({ output: "Compilation Error:\n" + compileError });
      }
      runProgram(path.join(filesDir, exeName), [], input, res, () => {
        try {
          fs.unlinkSync(path.join(filesDir, fileName));
          fs.unlinkSync(path.join(filesDir, exeName));
        } catch {}
      });
    });
    return;
  }

  // Python
  if (language === "python") {
    const fileName = `temp_${Date.now()}.py`;
    fs.writeFileSync(path.join(filesDir, fileName), code);
    runProgram("python", [fileName], input, res, () => {
      try {
        fs.unlinkSync(path.join(filesDir, fileName));
      } catch {}
    });
    return;
  }

  // JavaScript
  if (language === "javascript") {
    const fileName = `temp_${Date.now()}.js`;
    fs.writeFileSync(path.join(filesDir, fileName), code);
    runProgram("node", [fileName], input, res, () => {
      try {
        fs.unlinkSync(path.join(filesDir, fileName));
      } catch {}
    });
    return;
  }

  // Java
  if (language === "java") {
    const fileName = "Main.java";
    fs.writeFileSync(path.join(filesDir, fileName), code);
    const compile = spawn("javac", [fileName], { cwd: filesDir });
    let compileError = "";
    compile.stderr.on("data", (data) => (compileError += data.toString()));
    compile.on("close", (status) => {
      if (status !== 0)
        return res.json({ output: "Compilation Error:\n" + compileError });
      runProgram("java", ["Main"], input, res, () => {
        try {
          fs.unlinkSync(path.join(filesDir, "Main.java"));
          fs.unlinkSync(path.join(filesDir, "Main.class"));
        } catch {}
      });
    });
    return;
  }

  // HTML / CSS
  if (language === "html" || language === "css") {
    const fileName = `temp_${Date.now()}.${language}`;
    fs.writeFileSync(path.join(filesDir, fileName), code);
    return res.json({
      output: `File saved as ${fileName}. Open in browser to view.`,
    });
  }

  res.json({ output: "Language not supported" });
});

// ----------------- Start Server -----------------
app.listen(PORT, () => {
  console.log(`🔥 Server running at http://localhost:${PORT}`);
});
