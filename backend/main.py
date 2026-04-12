import os
import json
from pathlib import Path

from fastapi import FastAPI, Form, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
HISTORY_FILE = BASE_DIR / "history.json"


def load_history():
    if not HISTORY_FILE.exists():
        return []
    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def save_history(item):
    history = load_history()
    history.insert(0, item)
    history = history[:50]

    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)


@app.get("/")
def root():
    return {"message": "513 AI Studio Backend Running"}


@app.get("/history")
def get_history():
    return load_history()


@app.post("/generate")
async def generate(
    prompt: str = Form(""),
    platform: str = Form("Instagram"),
    brand: str = Form("513Travel"),
    tone: str = Form("Luxury"),
    location: str = Form("Africa"),
    short_caption: str = Form("false"),
    image: UploadFile = File(None)
):
    try:
        caption_length = "short" if str(short_caption).lower() == "true" else "full"

        if not prompt and not image:
            return {
                "hook": "Input needed",
                "caption": "Please enter a prompt or upload an image.",
                "hashtags": [],
                "cta": "Add a prompt or image and try again."
            }

        image_context = ""
        if image:
            image_context = f"""
An image was uploaded by the user.
Use the image as supporting context for the writing.
Do not mention technical image analysis.
Infer a premium travel mood, setting, atmosphere, and visual cues from the uploaded image if helpful.
"""

        system_prompt = f"""
You are an elite AI copywriter for premium African brands.

Brand: {brand}
Platform: {platform}
Tone: {tone}
Location: {location}
Caption Length: {caption_length}

Adapt style:
- Instagram = elegant, visual, premium
- Threads = thoughtful, conversational
- TikTok = punchy, trendy, scroll-stopping
- X = concise, sharp, engaging

{image_context}

Return ONLY valid JSON in this format:
{{
  "hook": "string",
  "caption": "string",
  "hashtags": ["#tag1", "#tag2"],
  "cta": "string"
}}
"""

        user_prompt = f"Create premium branded content for: {prompt or 'Generate from uploaded image only.'}"

        response = client.responses.create(
            model="gpt-5-mini",
            input=f"{system_prompt}\n\n{user_prompt}"
        )

        raw = response.output_text.strip()

        try:
            result = json.loads(raw)
        except Exception:
            result = {
                "hook": "Generated Hook",
                "caption": raw,
                "hashtags": ["#513Travel"],
                "cta": "DM us to begin."
            }

        save_history({
            "prompt": prompt or "[Image only]",
            "platform": platform,
            "brand": brand,
            "tone": tone,
            "location": location,
            "result": result
        })

        return result

    except Exception as e:
        return {
            "hook": "Error",
            "caption": str(e),
            "hashtags": [],
            "cta": "Check terminal logs."
        }