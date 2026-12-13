"""为 Windows x64 预览服务安装固定版本的 Qwen 与 llama.cpp"""

import hashlib
from pathlib import Path
import platform
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / ".local" / "ai"
MODEL = FOLDER / "Qwen3-1.7B-Q8_0.gguf"
MODEL_URL = "https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/"
MODEL_SHA = "061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a"
RUNTIME = FOLDER / "llama-b13171-bin-win-vulkan-x64.zip"
RUNTIME_URL = "https://github.com/ggml-org/llama.cpp/releases/download/b13171/"
RUNTIME_SHA = "71436f810fce3195ce5f90603184cc14da31f5401c60d1624ef8c723ff74a0cd"


def verify(path, expected):
    """分段读取大文件，对照上游公布的 SHA-256"""
    digest = hashlib.sha256()
    with path.open("rb") as source:
        block = source.read(1024 * 1024)
        while block:
            digest.update(block)
            block = source.read(1024 * 1024)
    if digest.hexdigest() != expected:
        raise ValueError("校验未通过，请检查文件 " + str(path))


def download(url, path, checksum):
    """优先复用校验通过的文件，下载中断后可再次运行脚本续传"""
    if path.exists():
        verify(path, checksum)
        return
    partial = path.with_suffix(path.suffix + ".partial")
    command = [
        "curl.exe", "--fail", "--location", "--retry", "2", "--continue-at", "-",
        "--output", str(partial), url
    ]
    subprocess.run(command, check=True)
    verify(partial, checksum)
    partial.rename(path)


def install():
    """运行时和模型均保存在项目本地，不进入网页或安装包"""
    if platform.system() != "Windows" or platform.machine().lower() not in ("amd64", "x86_64"):
        raise SystemExit("此安装脚本适用于 Windows x64")
    FOLDER.mkdir(parents=True, exist_ok=True)
    download(MODEL_URL + MODEL.name + "?download=true", MODEL, MODEL_SHA)
    download(RUNTIME_URL + RUNTIME.name, RUNTIME, RUNTIME_SHA)
    destination = FOLDER / "llama"
    if not (destination / "llama-server.exe").is_file():
        with ZipFile(RUNTIME) as archive:
            archive.extractall(destination)
    print("本机 AI 已就绪", FOLDER)


if __name__ == "__main__":
    install()
