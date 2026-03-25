from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import subprocess
import uuid
import platform
import shlex

app = Flask(__name__)
CORS(app)

FILES_FOLDER = "files"
os.makedirs(FILES_FOLDER, exist_ok=True)

# =============== RUN CODE =================
@app.route("/run", methods=["POST"])
def run_code():
    data = request.json
    code = data["code"]
    language = data["language"].lower()
    user_input = data.get("input", "")

    temp_id = str(uuid.uuid4())
    filename = ""
    exe_file = ""

    try:
        # ---------------- PYTHON ----------------
        if language == "python":
            filename = os.path.join(FILES_FOLDER, f"{temp_id}.py")
            with open(filename, "w", encoding="utf-8") as f:
                f.write(code)

            result = subprocess.run(
                ["python", filename],
                input=user_input,
                text=True,
                capture_output=True,
                timeout=5
            )

        # ---------------- JAVASCRIPT ----------------
        elif language == "javascript":
            filename = os.path.join(FILES_FOLDER, f"{temp_id}.js")
            with open(filename, "w", encoding="utf-8") as f:
                f.write(code)

            result = subprocess.run(
                ["node", filename],
                input=user_input,
                text=True,
                capture_output=True,
                timeout=5
            )

       # ---------------- C ----------------
elif language == "c":
    filename = os.path.join(FILES_FOLDER, f"{temp_id}.c")
    exe_file = os.path.join(FILES_FOLDER, f"{temp_id}.exe")  # Windows requires .exe
    with open(filename, "w", encoding="utf-8") as f:
        f.write(code)

    compile_cmd = f'gcc "{filename}" -o "{exe_file}"'
    compile_process = subprocess.run(shlex.split(compile_cmd), capture_output=True, text=True)

    if compile_process.returncode != 0:
        return jsonify({"output": compile_process.stderr})

    result = subprocess.run([exe_file], input=user_input, text=True, capture_output=True, timeout=5)

# ---------------- C++ ----------------
elif language == "cpp":
    filename = os.path.join(FILES_FOLDER, f"{temp_id}.cpp")
    exe_file = os.path.join(FILES_FOLDER, f"{temp_id}.exe")  # Windows requires .exe
    with open(filename, "w", encoding="utf-8") as f:
        f.write(code)

    compile_cmd = f'g++ "{filename}" -o "{exe_file}"'
    compile_process = subprocess.run(shlex.split(compile_cmd), capture_output=True, text=True)

    if compile_process.returncode != 0:
        return jsonify({"output": compile_process.stderr})

    result = subprocess.run([exe_file], input=user_input, text=True, capture_output=True, timeout=5)        else:
            return jsonify({"output": "Unsupported language"})

        output = (result.stdout or "") + (result.stderr or "")
        return jsonify({"output": output})

    except Exception as e:
        return jsonify({"output": str(e)})


# =============== SAVE FILE =================
@app.route("/save", methods=["POST"])
def save_file():
    data = request.json
    filename = data["filename"]
    code = data["code"]

    safe_filename = f"{uuid.uuid4()}_{filename.replace(' ', '_')}"
    filepath = os.path.join(FILES_FOLDER, safe_filename)
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(code)

    return jsonify({"message": "Saved", "saved_as": safe_filename})


# =============== LIST FILES =================
@app.route("/files", methods=["GET"])
def list_files():
    files = os.listdir(FILES_FOLDER)
    return jsonify(files)


# =============== OPEN FILE =================
@app.route("/files/<filename>", methods=["GET"])
def open_file(filename):
    filepath = os.path.join(FILES_FOLDER, filename)
    if not os.path.exists(filepath):
        return jsonify({"code": ""})
    with open(filepath, "r", encoding="utf-8") as f:
        return jsonify({"code": f.read()})


# =============== DELETE FILE =================
@app.route("/delete/<filename>", methods=["DELETE"])
def delete_file(filename):
    filepath = os.path.join(FILES_FOLDER, filename)
    if os.path.exists(filepath):
        os.remove(filepath)
    return jsonify({"message": "Deleted"})


if __name__ == "__main__":
    app.run(debug=True)