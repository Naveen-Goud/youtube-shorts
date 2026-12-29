#!/usr/bin/env python3
"""Render frames from web/index.html via Selenium + Headless Chromium (SwiftShader WebGL)."""
import argparse
import base64
import multiprocessing as mp
import os
import shutil
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

def parse_frames(spec, step=1):
    out = []
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            out.extend(range(int(a), int(b) + 1, step))
        else:
            out.append(int(part))
    return sorted(set(out))

def render_worker(args):
    worker_id, index_url, out_dir, frame_list, resume, quality, on_twos, max_frame = args
    opts = Options()
    opts.binary_location = "/usr/bin/chromium"
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--allow-file-access-from-files")
    opts.add_argument("--disable-web-security")
    opts.add_argument("--use-angle=swiftshader")
    opts.add_argument("--enable-unsafe-swiftshader")
    opts.add_argument("--ignore-gpu-blocklist")
    opts.add_argument("--window-size=540,960")
    service = Service("/usr/bin/chromedriver")
    driver = webdriver.Chrome(service=service, options=opts)
    try:
        driver.get(index_url)
        t0 = time.time()
        while time.time() - t0 < 20:
            if driver.execute_script("return window.ready === true;"):
                break
            time.sleep(0.1)
        else:
            raise RuntimeError(f"Worker {worker_id}: page never became ready.")

        done = 0
        start_t = time.time()
        for f in frame_list:
            out_path = os.path.join(out_dir, f"f{f:04d}.jpg")
            if resume and os.path.exists(out_path) and os.path.getsize(out_path) > 3000:
                if on_twos and f + 1 <= max_frame:
                    nxt = os.path.join(out_dir, f"f{f+1:04d}.jpg")
                    if not os.path.exists(nxt):
                        shutil.copyfile(out_path, nxt)
                done += 1
                continue
            data_url = driver.execute_script(
                f"window.renderFrame({f}); return document.querySelector('canvas').toDataURL('image/jpeg', {quality});"
            )
            b64 = data_url.split(",", 1)[1]
            raw = base64.b64decode(b64)
            with open(out_path, "wb") as fp:
                fp.write(raw)
            if on_twos and f + 1 <= max_frame:
                with open(os.path.join(out_dir, f"f{f+1:04d}.jpg"), "wb") as fp:
                    fp.write(raw)
            done += 1
            if done % 30 == 0 or done == len(frame_list):
                el = time.time() - start_t
                fps = done / max(el, 0.01)
                print(f"[w{worker_id}] {done}/{len(frame_list)} unique frames ({fps:.2f} f/s, last=f{f:04d})", flush=True)
    finally:
        driver.quit()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out_dir")
    ap.add_argument("frames")
    ap.add_argument("--web", default="web")
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--quality", type=float, default=0.94)
    ap.add_argument("--on-twos", action="store_true")
    ap.add_argument("--max-frame", type=int, default=1332)
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    step = 2 if args.on_twos else 1
    frames = parse_frames(args.frames, step=step)
    resume = os.environ.get("RESUME", "0") == "1"
    index_url = "file://" + os.path.abspath(os.path.join(args.web, "index.html"))
    t0 = time.time()
    n_workers = min(max(1, args.workers), len(frames))
    chunks = [frames[i::n_workers] for i in range(n_workers)]
    tasks = [(i, index_url, os.path.abspath(args.out_dir), chunks[i], resume, args.quality, args.on_twos, args.max_frame) for i in range(n_workers)]
    if n_workers == 1:
        render_worker(tasks[0])
    else:
        with mp.Pool(n_workers) as pool:
            pool.map(render_worker, tasks)
    print(f"Rendered {len(frames)} unique frames in {time.time() - t0:.1f}s -> {args.out_dir}", flush=True)

if __name__ == "__main__":
    main()
