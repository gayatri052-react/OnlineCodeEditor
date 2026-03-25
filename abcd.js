const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const multer = require("multer");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// ================= FOLDERS =================
const filesDir = path.join(__dirname, "files");
const uploadDir = path.join(__dirname, "uploads");

if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir);
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// ================= FILE UPLOAD =================
const upload = multer({ dest: uploadDir });
app.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  res.json({ message: "File uploaded", filename: req.file.filename });
});

// ================= SAVE FILE =================
app.post("/save", (req, res) => {
  const { filename, code } = req.body;
  if (!filename || !code)
    return res.status(400).json({ error: "Missing filename or code" });
  fs.writeFileSync(path.join(filesDir, filename), code);
  res.json({ message: "File saved successfully" });
});

// ================= GET FILE LIST =================
app.get("/files", (req, res) => {
  const files = fs.readdirSync(filesDir);
  res.json(files);
});

// ================= GET SINGLE FILE =================
app.get("/files/:name", (req, res) => {
  const filePath = path.join(filesDir, req.params.name);
  if (!fs.existsSync(filePath))
    return res.status(404).json({ error: "File not found" });
  const code = fs.readFileSync(filePath, "utf8");
  res.json({ code });
});

// ================= DELETE FILE =================
app.delete("/delete/:name", (req, res) => {
  const filePath = path.join(filesDir, req.params.name);
  if (!fs.existsSync(filePath))
    return res.status(404).json({ error: "File not found" });
  fs.unlinkSync(filePath);
  res.json({ message: "File deleted" });
});

// ================= RUN CODE =================
app.post("/run", (req, res) => {
  const { code, language, input } = req.body;
  if (!code || !language)
    return res.json({ output: "Code or language missing" });

  const exePath = path.join(filesDir, "program.exe");

  // ---------------- C ----------------
  if (language === "c") {
    const filePath = path.join(filesDir, "temp.c");
    const fixedCode = code.replace(
      /scanf\s*\(\s*"%d\s*,?\s*%d"\s*,\s*&a\s*,\s*&b\s*\)/,
      'scanf("%d %d", &a, &b)'
    );
    fs.writeFileSync(filePath, fixedCode);
    if (fs.existsSync(exePath)) fs.unlinkSync(exePath);

    const compile = spawn("C:\\msys64\\ucrt64\\bin\\gcc.exe", [
      filePath,
      "-std=c23",
      "-o",
      exePath,
    ]);
    handleCompile(compileC, exePath, input, res);
  }

  // ---------------- C++ ----------------
  else if (language === "cpp") {
    const filePath = path.join(filesDir, "temp.cpp");
    const fixedCode = code.replace(
      /scanf\s*\(\s*"%d\s*,?\s*%d"\s*,\s*&a\s*,\s*&b\s*\)/,
      'scanf("%d %d", &a, &b)'
    );
    fs.writeFileSync(filePath, fixedCode);
    if (fs.existsSync(exePath)) fs.unlinkSync(exePath);

    const compileCpp = spawn("C:\\msys64\\ucrt64\\bin\\g++.exe", [
      filePath,
      "-std=c++23",
      "-o",
      exePath,
    ]);
    handleCompile(compileCpp, exePath, input, res);
  }

  // ---------------- PYTHON ----------------
  else if (language === "python") {
    const filePath = path.join(filesDir, "temp.py");
    fs.writeFileSync(filePath, code);
    const run = spawn("python", [filePath], { cwd: uploadDir });
    execute(run, input, res);
  }

  // ---------------- JAVASCRIPT ----------------
  else if (language === "javascript") {
    const filePath = path.join(filesDir, "temp.js");
    fs.writeFileSync(filePath, code);
    const run = spawn("node", [filePath]);
    execute(run, input, res);
  }

  // ---------------- JAVA ----------------
  else if (language === "java") {
    const match = code.match(/public\s+class\s+(\w+)/);
    if (!match) return res.json({ output: "Error: No public class found" });

    const className = match[1];
    const javaFile = path.join(filesDir, `${className}.java`);
    fs.writeFileSync(javaFile, code);

    const compile = spawn("javac", [javaFile]);
    let errorData = "";
    compile.stderr.on("data", (data) => {
      errorData += data.toString();
    });
    compile.on("close", (status) => {
      if (status !== 0)
        return res.json({ output: "Compilation Error:\n" + errorData });
      const run = spawn("java", ["-cp", filesDir, className]);
      execute(run, input, res);
    });
  } else {
    res.json({ output: "Unsupported language" });
  }
});

function handleCompile(compileProcess, exePath, input, res) {
  let errorData = "";
  compileProcess.stderr.on("data", (data) => {
    errorData += data.toString();
  });
  compileProcess.on("close", (status) => {
    if (status !== 0)
      return res.json({ output: "Compilation Error:\n" + errorData });
    const run = spawn(exePath); // Node runs .exe directly
    execute(run, input, res);
  });
}

// ================= EXECUTION HANDLER =================
function execute(proc, input, res) {
  let output = "";
  let error = "";

  const timer = setTimeout(() => {
    proc.kill();
    res.json({ output: "Execution Timeout (5s limit)" });
  }, 5000);

  proc.stdout.on("data", (data) => {
    output += data.toString();
  });
  proc.stderr.on("data", (data) => {
    error += data.toString();
  });

  if (input) proc.stdin.write(input + "\n");
  proc.stdin.end();

  proc.on("close", () => {
    clearTimeout(timer);
    res.json({ output: output || error });
  });
}

app.listen(PORT, () => {
  console.log(`🔥 Server running at http://localhost:${PORT}`);
});
