"""
아이 사진 주인공 엔진 — 사진 한 장 + 고른 모습 → 우리 3D 화풍의 그 아이 주인공 (2026-10-10).

왜 우리 GPU인가: Gemini·OpenAI·FLUX 약관이 미성년자 사진을 금지한다 → 상업 사용이 열린 오픈 모델
Qwen-Image-Edit-2511(Apache-2.0) + Lightning 8단계 LoRA(Apache-2.0)를 Modal에서 직접 돌린다.

방법(편집장 «3차» 승인안): ① 사진 + 우리 화풍 참고(style_3d.png) → 기본 주인공  ② 기본 주인공 + 사진 → 옷만 바꾼 모습.
개인정보: 사진은 메모리에서만 쓰고 **어디에도 저장하지 않는다**(디스크·로그 0). 요청 본문은 로그에 남기지 않는다.
배포: `modal deploy infra/modal/photo_hero.py` · 비밀: Modal Secret `lt-photo-hero`(PHOTO_HERO_TOKEN).
"""
import base64, io, math, time
import modal

app = modal.App("lt-photo-hero")
vol = modal.Volume.from_name("lt-hf-cache", create_if_missing=True)
image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git")
    .pip_install("torch==2.8.0", "torchvision==0.23.0", "transformers>=4.51", "accelerate", "safetensors",
                 "sentencepiece", "peft", "pillow", "scipy", "numpy", "fastapi[standard]", "huggingface_hub[hf_transfer]")
    .pip_install("git+https://github.com/huggingface/diffusers")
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


@app.cls(image=image, gpu="H100", volumes={"/cache": vol}, timeout=600, scaledown_window=300,
         max_containers=2, secrets=[modal.Secret.from_name("lt-photo-hero")])
class PhotoHero:
    @modal.enter()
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

    def _run(self, images, prompt, seed):
        import torch
        return self.pipe(image=images, prompt=prompt, negative_prompt=" ", true_cfg_scale=1.0, height=1152, width=864,
                         num_inference_steps=8, generator=torch.manual_seed(seed)).images[0]

    @modal.fastapi_endpoint(method="POST")
    def hero(self, body: dict, authorization: str | None = None):
        import os
        from fastapi import Header, HTTPException  # noqa: F401
        from PIL import Image
        token = os.environ.get("PHOTO_HERO_TOKEN", "")
        if not token or body.get("token") != token:
            raise HTTPException(status_code=401, detail="unauthorized")
        raw = base64.b64decode(body.get("photo", ""), validate=False)
        if not raw or len(raw) > MAX_PHOTO_BYTES:
            raise HTTPException(status_code=400, detail="bad photo")
        character = body.get("character") or "child"
        seed = int(body.get("seed") or 21)
        t = time.time()
        photo = Image.open(io.BytesIO(raw)).convert("RGB")
        photo.thumbnail((1024, 1024))
        base = self._run([photo, self.style], BASE, seed)
        out = base if character not in OUTFITS else self._run([base, photo], ROLE + OUTFITS[character], seed)
        out = _whiten(out)
        buf = io.BytesIO()
        out.save(buf, format="WEBP", quality=90)
        del raw, photo, base  # 사진은 여기서 끝 — 저장·로그 없음
        return {"image": base64.b64encode(buf.getvalue()).decode(), "ms": int((time.time() - t) * 1000)}
