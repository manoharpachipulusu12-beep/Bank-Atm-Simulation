"""
Makes app-wasm.js from main.c, so the browser can run the C program.
Needed only after changing main.c.

  1. pip install ziglang      (only once)
  2. python compile.py
"""
import base64
import os
import subprocess
import sys

exports = ["getInput", "getOutput", "setClock", "loadSampleData", "runOperation"]
command = [sys.executable, "-m", "ziglang", "cc", "main.c", "-o", "app.wasm",
           "-target", "wasm32-wasi", "-mexec-model=reactor", "-Os", "-s"]
command += ["-Wl,--export=" + name for name in exports]

subprocess.run(command, check=True)

with open("app.wasm", "rb") as file:
    code = base64.b64encode(file.read()).decode()
with open("app-wasm.js", "w") as file:
    file.write("// Made from main.c by compile.py. Do not edit.\n")
    file.write('const C_PROGRAM = "' + code + '";\n')

os.remove("app.wasm")
print("app-wasm.js is ready")
