"""
Prints tools/resume/resume.html to assets/K-Sri-Rishikesh-Varma-Resume.pdf with
headless Chrome (A4, no header or footer). Edit the HTML, then run:

    python tools/build_resume.py
"""

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "tools" / "resume" / "resume.html"
OUT = ROOT / "assets" / "K-Sri-Rishikesh-Varma-Resume.pdf"
CHROME = [
    Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
    Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
    Path("/usr/bin/google-chrome"),
]


def main():
    chrome = next((c for c in CHROME if c.exists()), None)
    if not chrome:
        sys.exit("Chrome not found")
    subprocess.run([
        str(chrome), "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
        f"--print-to-pdf={OUT}", SRC.as_uri(),
    ], check=True, capture_output=True)
    print("wrote", OUT, f"({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
