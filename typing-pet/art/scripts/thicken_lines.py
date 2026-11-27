"""생성 원본의 짙은 외곽선만 일정하게 굵힌다 (캐릭터끼리 선 굵기를 맞출 때).

짙은 선 픽셀을 골라 반지름 r 만큼 넓혀 선 색으로 덧칠한다. 눈동자처럼 속이 찬 짙은 덩어리는 건드리지 않는다
(넓히면 눈이 커지고 하이라이트가 줄어든다).

사용법: art/.venv/bin/python art/scripts/thicken_lines.py --r 2 -o <출력 폴더> <png...>
"""
import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


def disk(r: int) -> np.ndarray:
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def thicken(rgb: np.ndarray, r: int, blob: int) -> np.ndarray:
    f = rgb.astype(np.float32)
    luma = f @ np.array([0.299, 0.587, 0.114], np.float32)
    # 선의 진하기 (0~1): 짙은 갈색 선은 luma 40 근처, 채움색은 150 이상
    a = np.clip((150.0 - luma) / 90.0, 0.0, 1.0)
    hard = (a > 0.6).astype(np.uint8)
    # 속이 찬 덩어리 (지름 blob px 넘는 곳)와 그 둘레는 그대로 둔다
    core = cv2.erode(hard, disk(blob // 2))
    keep = cv2.dilate(core, disk(blob // 2 + r + 3)).astype(np.float32)
    keep = cv2.GaussianBlur(keep, (0, 0), 2.0)  # 경계에서 굵기가 서서히 바뀌게
    grown = cv2.dilate(a, disk(r))
    grown = cv2.GaussianBlur(grown, (0, 0), 0.6)
    grown = np.maximum(grown, a)
    grown = grown * (1 - keep) + a * keep
    line = np.median(f[hard > 0], axis=0) if hard.any() else np.array([58, 42, 37], np.float32)
    add = np.clip(grown - a, 0.0, 1.0)[..., None]
    out = f * (1 - add) + line * add
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="+")
    ap.add_argument("-o", "--out", required=True)
    ap.add_argument("--r", type=int, default=2, help="넓히는 반지름 px (선 굵기가 2r 늘어난다)")
    ap.add_argument("--blob", type=int, default=16, help="이보다 굵은 짙은 덩어리는 건드리지 않음 (px)")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for p in a.files:
        rgb = np.asarray(Image.open(p).convert("RGB"))
        Image.fromarray(thicken(rgb, a.r, a.blob)).save(out / Path(p).name)
        print(out / Path(p).name)


if __name__ == "__main__":
    main()
