const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 5000;

// Directories for files and saved projects
const filesDir = path.join(__dirname, "files");
const savedDir = path.join(__dirname, "saved_projects");

// Create directories if not exist
if (!fs.existsSync(filesDir)) fs.mkdirSync(filesDir);
if (!fs.existsSync(savedDir)) fs.mkdirSync(savedDir);

// ----------------- RUN CODE -----------------
app.post("/run", async (req, res) => {
  const { code, language, input } = req.body;
  if (!code || !language)
    return res.json({ output: "Code or language missing" });

  const fileMap = {
    c: "temp.c",
    cpp: "temp.cpp",
    python: "temp.py",
    javascript: "temp.js",
    java: "Main.java",
    html: "temp.html",
    css: "temp.css",
  };

  const fileName = fileMap[language];
  const filePath = path.join(filesDir, fileName);
  const exePath = path.join(filesDir, "temp.exe");

  try {
    fs.writeFileSync(filePath, code);

    if (language === "c" || language === "cpp") {
      const compiler =
        language === "c"
          ? "C:\\TDM-GCC-64\\bin\\gcc.exe"
          : "C:\\TDM-GCC-64\\bin\\g++.exe";

      const command = `"${compiler}" "${filePath}" -o "${exePath}"`;

      const compile = spawn(command, { shell: true });

      let compileError = "";
      compile.stderr.on("data", (data) => (compileError += data.toString()));

      compile.on("close", (status) => {
        if (status !== 0)
          return res.json({ output: "Compilation Error:\n" + compileError });

        // Run executable
        const run = spawn(`"${exePath}"`, { shell: true });

        let output = "";
        run.stdout.on("data", (data) => (output += data.toString()));
        run.stderr.on("data", (data) => (output += data.toString()));

        if (input) run.stdin.write(input + "\n");
        run.stdin.end();

        run.on("close", () => res.json({ output }));
      });
    } else if (language === "python") {
      const run = spawn("python", [`"${filePath}"`], { shell: true });
      let output = "";
      run.stdout.on("data", (data) => (output += data.toString()));
      run.stderr.on("data", (data) => (output += data.toString()));
      if (input) run.stdin.write(input + "\n");
      run.stdin.end();
      run.on("close", () => res.json({ output }));
    } else if (language === "javascript") {
      const run = spawn("node", [`"${filePath}"`], { shell: true });
      let output = "";
      run.stdout.on("data", (data) => (output += data.toString()));
      run.stderr.on("data", (data) => (output += data.toString()));
      if (input) run.stdin.write(input + "\n");
      run.stdin.end();
      run.on("close", () => res.json({ output }));
    } else if (language === "java") {
      const compile = spawn("javac", [`"${filePath}"`], { shell: true });
      let compileError = "";
      compile.stderr.on("data", (data) => (compileError += data.toString()));

      compile.on("close", (status) => {
        if (status !== 0)
          return res.json({ output: "Compilation Error:\n" + compileError });

        const run = spawn("java", ["-cp", `"${filesDir}"`, "Main"], {
          shell: true,
        });
        let output = "";
        run.stdout.on("data", (data) => (output += data.toString()));
        run.stderr.on("data", (data) => (output += data.toString()));
        if (input) run.stdin.write(input + "\n");
        run.stdin.end();
        run.on("close", () => res.json({ output }));
      });
    } else if (language === "html" || language === "css") {
      // Just return code for preview
      return res.json({ output: code });
    } else {
      return res.json({ output: "Language not supported" });
    }
  } catch (err) {
    res.json({ output: "Error: " + err.message });
  }
});

// ----------------- FILE MANAGEMENT -----------------
app.get("/files", (req, res) => {
  const files = fs.readdirSync(savedDir);
  res.json(files);
});

app.get("/files/:filename", (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(savedDir, filename);
  if (!fs.existsSync(filePath))
    return res.status(404).json({ error: "File not found" });
  res.json({ code: fs.readFileSync(filePath, "utf8") });
});

app.post("/save", (req, res) => {
  const { filename, code } = req.body;
  if (!filename || !code)
    return res.status(400).json({ error: "Missing data" });
  fs.writeFileSync(path.join(savedDir, filename), code);
  res.json({ status: "success" });
});

app.delete("/delete/:filename", (req, res) => {
  const filePath = path.join(savedDir, req.params.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return res.json({ status: "deleted" });
  }
  res.status(404).json({ error: "File not found" });
});

// Start server
app.listen(PORT, () => {
  console.log(`🔥 Server running on http://localhost:${PORT}`);
});
