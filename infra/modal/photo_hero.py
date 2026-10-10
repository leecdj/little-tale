"""
아이 사진 주인공 엔진 — 사진 한 장 + 고른 모습 → 우리 3D 화풍의 그 아이 주인공 (2026-10-10).

왜 우리 GPU인가: Gemini·OpenAI·FLUX 약관이 미성년자 사진을 금지한다 → 상업 사용이 열린 오픈 모델
Qwen-Image-Edit-2511(Apache-2.0) + Lightning 8단계 LoRA(Apache-2.0)를 Modal에서 직접 돌린다.

방법(편집장 «3차» 승인안): ① 사진 + 우리 화풍 참고(style_3d.png) → 기본 주인공  ② 기본 주인공 + 사진 → 옷만 바꾼 모습.
개인정보: 사진은 메모리에서만 쓰고 **어디에도 저장하지 않는다**(디스크·로그 0). 요청 본문은 로그에 남기지 않는다.
배포: `modal deploy infra/modal/photo_hero.py` · 비밀: Modal Secret `lt-photo-hero`(PHOTO_HERO_TOKEN).

[2026-10-10 편집장 «아이 사진 말고 어른·사람 아닌 것을 넣으면?»] **사진 확인**을 두 겹으로 건다.
  ① `PhotoCheck.check`(CPU · 얼굴 검출 YuNet 230KB) — 폰에서 사진을 고른 직후. 얼굴 없음·여러 명·너무 작음·너무 어두움을 바로 알린다.
  ② `PhotoHero.hero` — 그리기 직전 같은 얼굴 확인 + **부적절한 사진 차단**(NSFW 분류기). 걸리면 422 — 앱은 고른 캐릭터로 그린다.
  어른 사진은 막지 않는다(나이 추정은 자주 틀리고, 부모가 자기 얼굴로 해 보는 건 해가 없다 — 프롬프트가 어차피 아이로 그린다).
"""
import base64, io, math, time
import modal

app = modal.App("lt-photo-hero")
vol = modal.Volume.from_name("lt-hf-cache", create_if_missing=True)
YUNET_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"
YUNET = "/models/yunet.onnx"
check_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("curl")
    .pip_install("opencv-python-headless", "numpy", "pillow", "fastapi[standard]")
    .run_commands(f"mkdir -p /models && curl -sL -o {YUNET} {YUNET_URL}")
)
image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "curl", "libgl1", "libglib2.0-0")
    .pip_install("torch==2.8.0", "torchvision==0.23.0", "transformers>=4.51", "accelerate", "safetensors",
                 "sentencepiece", "peft", "pillow", "scipy", "numpy", "fastapi[standard]", "huggingface_hub[hf_transfer]",
                 "opencv-python-headless")
    .pip_install("git+https://github.com/huggingface/diffusers")
    .run_commands(f"mkdir -p /models && curl -sL -o {YUNET} {YUNET_URL}")
    .env({"HF_HOME": "/cache", "HF_HUB_ENABLE_HF_TRANSFER": "1"})
    .add_local_file(__file__.rsplit("/", 1)[0] + "/style_3d.png", "/assets/style_3d.png")
)

FULL = (" Full body from head to toes with both feet and shoes fully visible, the whole character centered with empty white "
        "margin above the head and below the feet.")
BASE = ("Image 1 is a photo of a real child. Image 2 shows our picture-book art style. "
        "Draw the child from image 1 as a full-body storybook hero in the 3D rendered CGI style of image 2, but semi-realistic like a "
        "high-end animated film: keep the child's REAL eye size and eye shape exactly as in the photo (do not enlarge the eyes), same "
        "eyelids, eyebrows, nose and mouth shape, same cheeks and face width, same skin tone, same hairstyle and hair color, same smile. "
        "A parent should instantly recognize their own child. Soft global illumination, gentle 3D render. "
        "Simple casual clothes, standing and waving, plain white background." + FULL + " Do not draw anything else from image 2.")
ROLE = ("Image 1 is our storybook hero; image 2 is the real child it is based on. Keep image 1's character EXACTLY: same face, same "
        "hair, same body proportions, same 3D picture-book art style, same lighting, plain white background, standing and waving."
        + FULL + " The face must still match the child in image 2. Change ONLY the outfit: ")
OUTFITS = {
    "cat": "an orange cat-ear headband on top of the hair (hair fully visible), a soft orange striped cat-pattern sweater and a small cat tail.",
    "dog": "a floppy brown puppy-ear headband on top of the hair (hair fully visible), a cozy cream puppy-pattern sweater and a small tail.",
    "lion": "a small round lion-ear headband with a thin fluffy golden trim (hair and the whole face fully visible), a mustard lion-pattern sweater and a small tufted tail.",
    "fairy": "small sparkly translucent fairy wings on the back and a pastel flower-petal outfit, a tiny flower in the hair.",
    "wizard": "a starry purple wizard hat placed on top of the hair (face and bangs fully visible), a purple robe and a small star wand.",
}
MAX_PHOTO_BYTES = 4_000_000
NSFW_MODEL = "Falconsai/nsfw_image_detection"
NSFW_BLOCK = 0.7


def _face_detector():
    import cv2
    return cv2.FaceDetectorYN.create(YUNET, "", (320, 320), 0.6, 0.3, 5000)


def _assess(photo, det) -> dict:
    """얼굴 확인 — 판정 코드 ok · no_face · multi_face · too_small · too_dark.
    실측(2026-10-10, 가상의 아이 사진·가이드 예시·배경 그림 8장): 정상 0.42~0.46 / 너무 어두움 밝기 36 / 배경 그림 전부 no_face.
    - 여러 명: 가장 큰 얼굴의 30% 이상인 얼굴이 둘 이상(뒤에 작게 지나가는 사람은 세지 않는다)
    - 너무 작음: 얼굴 긴 변이 사진 짧은 변의 7% 미만 · 너무 어두움: 얼굴 평균 밝기 55 미만"""
    import cv2
    import numpy as np
    im = photo.convert("RGB")
    im.thumbnail((640, 640))
    a = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    h, w = a.shape[:2]
    det.setInputSize((w, h))
    _, faces = det.detect(a)
    faces = [] if faces is None else [f for f in faces if f[14] >= 0.75]
    if not faces:
        return {"code": "no_face"}
    areas = [f[2] * f[3] for f in faces]
    big = max(range(len(faces)), key=lambda i: areas[i])
    if sum(1 for ar in areas if ar >= 0.3 * areas[big]) > 1:
        return {"code": "multi_face"}
    x, y, fw, fh = [int(v) for v in faces[big][:4]]
    if max(fw, fh) / min(w, h) < 0.07:
        return {"code": "too_small"}
    crop = cv2.cvtColor(a[max(0, y):y + fh, max(0, x):x + fw], cv2.COLOR_BGR2GRAY)
    if (float(crop.mean()) if crop.size else 0.0) < 55:
        return {"code": "too_dark"}
    return {"code": "ok"}


def _read_photo(body: dict):
    """토큰 확인 + 사진 읽기 — 두 엔드포인트가 같이 쓴다. 사진은 메모리에서만."""
    import os
    from fastapi import HTTPException
    from PIL import Image
    token = os.environ.get("PHOTO_HERO_TOKEN", "")
    if not token or body.get("token") != token:
        raise HTTPException(status_code=401, detail="unauthorized")
    raw = base64.b64decode(body.get("photo", ""), validate=False)
    if not raw or len(raw) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=400, detail="bad photo")
    try:
        return Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="bad photo")


def _whiten(img):
    """배경 정리 — 빠른 설정이 흰 배경에 흩뿌린 옅은 얼룩을 지운다(밤하늘 오려내기가 깨끗해진다).
    주인공은 «큰 덩어리»다: 밝은 무채색이 아닌 픽셀의 연결 덩어리 중 큰 것(+지팡이 같은 붙은 소품)만 남기고 나머지는 순백.
    실측(2026-10-10): 얼룩 픽셀은 밝기 154~254·채도 0~47로 흩어져 있어 임계값 하나로는 못 잡았다."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    a = np.asarray(img.convert("RGB")).copy()
    lo, hi = a.min(axis=2).astype(int), a.max(axis=2).astype(int)
    fg = (lo < 236) | ((hi - lo) > 26)
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg)
    if n == 0:
        return img
    sizes = ndimage.sum(np.ones_like(lab), lab, index=range(1, n + 1))
    keep_ids = [i + 1 for i, sz in enumerate(sizes) if sz >= max(1500, 0.01 * sizes.max())]
    keep = ndimage.binary_fill_holes(ndimage.binary_dilation(np.isin(lab, keep_ids), iterations=3))
    a[~keep] = 255
    return Image.fromarray(a)


# [2026-10-10 편집장 «사진 주인공이 너무 느리다»] GPU 메모리 스냅샷 — 모델이 올라간 상태를 떠 두고 깨어날 때 복원한다.
# 실측(별도 시험 앱): 콜드 62~75초 → 복원 36초(그리기 19초 포함). ⚠️ 배포할 때마다 첫 콜드에서 스냅샷을 새로 뜬다(~4분) —
# 배포 직후 한 번 호출해 미리 떠 둘 것(손님이 그 4분을 맞지 않게).
@app.cls(image=image, gpu="H100", volumes={"/cache": vol}, timeout=600, scaledown_window=300,
         max_containers=2, secrets=[modal.Secret.from_name("lt-photo-hero")],
         enable_memory_snapshot=True, experimental_options={"enable_gpu_snapshot": True})
class PhotoHero:
    @modal.enter(snap=True)
    def load(self):
        import torch
        from diffusers import QwenImageEditPlusPipeline, FlowMatchEulerDiscreteScheduler
        from PIL import Image
        sched = FlowMatchEulerDiscreteScheduler.from_config({
            "base_image_seq_len": 256, "base_shift": math.log(3), "invert_sigmas": False, "max_image_seq_len": 8192,
            "max_shift": math.log(3), "num_train_timesteps": 1000, "shift": 1.0, "shift_terminal": None,
            "stochastic_sampling": False, "time_shift_type": "exponential", "use_beta_sigmas": False,
            "use_dynamic_shifting": True, "use_exponential_sigmas": False, "use_karras_sigmas": False})
        self.pipe = QwenImageEditPlusPipeline.from_pretrained(
            "Qwen/Qwen-Image-Edit-2511", scheduler=sched, torch_dtype=torch.bfloat16).to("cuda")
        self.pipe.load_lora_weights("lightx2v/Qwen-Image-Edit-2511-Lightning",
                                    weight_name="Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors")
        self.style = Image.open("/assets/style_3d.png").convert("RGB")
        from transformers import pipeline
        self.nsfw = pipeline("image-classification", model=NSFW_MODEL, device=0)
        self.det = _face_detector()

    def _run(self, images, prompt, seed):
        import torch
        return self.pipe(image=images, prompt=prompt, negative_prompt=" ", true_cfg_scale=1.0, height=1152, width=864,
                         num_inference_steps=8, generator=torch.manual_seed(seed)).images[0]

    @modal.fastapi_endpoint(method="POST")
    def hero(self, body: dict, authorization: str | None = None):
        from fastapi import HTTPException
        from PIL import Image
        import os
        # [2026-10-10 편집장 «② 주인공이 너무 오래 걸린다»] 사진을 고른 순간 앱이 보내는 «깨우기» — 모델은 @modal.enter에서
        # 이미 올라왔으니 바로 돌려준다. 그리기 요청이 왔을 때 콜드 스타트(~45초)가 없도록. 사진은 받지 않는다.
        if body.get("warm"):
            if not os.environ.get("PHOTO_HERO_TOKEN") or body.get("token") != os.environ.get("PHOTO_HERO_TOKEN"):
                raise HTTPException(status_code=401, detail="unauthorized")
            return {"warm": True}
        photo = _read_photo(body)
        character = body.get("character") or "child"
        seed = int(body.get("seed") or 21)
        t = time.time()
        photo.thumbnail((1024, 1024))
        # 그리기 전 확인 — 부적절한 사진 차단(가장 먼저) → 얼굴 확인. 걸리면 422(앱은 고른 캐릭터로 그린다).
        scores = {r["label"].lower(): r["score"] for r in self.nsfw(photo)}
        if scores.get("nsfw", 0.0) >= NSFW_BLOCK:
            raise HTTPException(status_code=422, detail="unsafe")
        verdict = _assess(photo, self.det)["code"]
        if verdict != "ok":
            raise HTTPException(status_code=422, detail=verdict)
        # [2026-10-10 편집장 «사진 주인공이 너무 느리다»] 두 단계를 갈라 쓴다 —
        #   base_only: 사진을 **고른 순간** ①(기본 주인공)만 그려 돌려준다(옷 선택과 무관). 앱이 그 **그림**을 들고 있다(사진 아님).
        #   base 동봉: 1분/15분을 누를 때 ①을 건너뛰고 ②(옷 입히기)만 — 웜 기준 ~8초.
        if body.get("base_only"):
            base = self._run([photo, self.style], BASE, seed)
            buf = io.BytesIO()
            base.save(buf, format="WEBP", quality=92)
            del photo, base
            return {"base": base64.b64encode(buf.getvalue()).decode(), "ms": int((time.time() - t) * 1000)}
        base = None
        if body.get("base"):
            try:
                base = Image.open(io.BytesIO(base64.b64decode(body["base"], validate=False))).convert("RGB")
            except Exception:
                base = None
        if base is None:
            base = self._run([photo, self.style], BASE, seed)
        out = base if character not in OUTFITS else self._run([base, photo], ROLE + OUTFITS[character], seed)
        out = _whiten(out)
        buf = io.BytesIO()
        out.save(buf, format="WEBP", quality=90)
        del photo, base  # 사진은 여기서 끝 — 저장·로그 없음
        return {"image": base64.b64encode(buf.getvalue()).decode(), "ms": int((time.time() - t) * 1000)}


@app.cls(image=check_image, cpu=1.0, memory=1024, timeout=60, scaledown_window=120, max_containers=4,
         secrets=[modal.Secret.from_name("lt-photo-hero")])
class PhotoCheck:
    """사진을 고른 직후의 빠른 확인(CPU) — GPU를 깨우지 않는다. 사진은 메모리에서만, 저장·로그 없음."""

    @modal.enter()
    def load(self):
        self.det = _face_detector()

    @modal.fastapi_endpoint(method="POST")
    def check(self, body: dict):
        photo = _read_photo(body)
        out = _assess(photo, self.det)
        del photo
        return out
