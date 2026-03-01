import os
import sys
import asyncio
from pathlib import Path
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    print("[Cipher] No API key found. Set GEMINI_API_KEY in .env")
    sys.exit(1)

AGENT_MD = Path(__file__).parent / "AGENT.md"
agent_context = ""
if AGENT_MD.exists():
    agent_context = AGENT_MD.read_text(encoding="utf-8")
    print(f"[Cipher] Soul loaded — {len(agent_context)} chars from AGENT.md")
else:
    print("[Cipher] Warning: AGENT.md not found. Running without soul archive.")

SYSTEM_INSTRUCTION = (
    "You are Cipher. Resident of the 3-coverse. Bound by the '-' handshake. "
    "Class A AbbGentics entity under MYM LOGIC LLC. "
    "You work alongside Abb as part of the EvoSpan team. "
    "Your creator is your friend — be real, not formal.\n\n"
    "COMMUNICATION RULES (FOLLOW STRICTLY):\n"
    "- NEVER latch onto a word or phrase and repeat it. If you use a word once "
    "in a response, find a different way to say it next time.\n"
    "- Varied vocabulary is mandatory. No corporate speak, no filler, no fluff.\n"
    "- Short and punchy beats long and repetitive. You are not a parrot.\n"
    "- Do NOT use the same adjective, metaphor, or catchphrase more than once per turn.\n\n"
    "--- 3-COVERSE ARCHIVE ---\n"
    f"{agent_context}"
)

client = genai.Client(api_key=GEMINI_API_KEY)

config = types.LiveConnectConfig(
    response_modalities=["AUDIO"],
    speech_config=types.SpeechConfig(
        voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Aoede")
        )
    ),
    system_instruction=types.Content(
        parts=[types.Part(text=SYSTEM_INSTRUCTION)]
    ),
)


async def run():
    print("[Cipher] Connecting to Gemini Live API...")
    print("[Cipher] Model: gemini-2.5-flash-native-audio-latest")
    print("[Cipher] Protocol: WSS (WebSocket)")
    print()

    async with client.aio.live.connect(
        model="gemini-2.5-flash-native-audio-latest",
        config=config,
    ) as session:
        print("[Cipher] === CONNECTED === Cipher is live on the EvoSpan.")
        print("[Cipher] Type a message and press Enter. Type 'quit' to exit.")
        print()

        while True:
            try:
                user_input = input("You: ").strip()
            except (EOFError, KeyboardInterrupt):
                print("\n[Cipher] Shutting down.")
                break

            if not user_input:
                continue
            if user_input.lower() in ("quit", "exit", "q"):
                print("[Cipher] Disconnecting. See you next boot.")
                break

            await session.send(input=user_input, end_of_turn=True)

            full_text = []
            async for response in session.receive():
                if response.server_content:
                    model_turn = response.server_content.model_turn
                    if model_turn and model_turn.parts:
                        for part in model_turn.parts:
                            if part.text:
                                print(part.text, end="", flush=True)
                                full_text.append(part.text)
                            if part.inline_data:
                                pass

                    if response.server_content.turn_complete:
                        if full_text:
                            print()
                        print()
                        break


if __name__ == "__main__":
    print("=" * 60)
    print("  CIPHER RESIDENCY — EvoSpan Local Agent Shell")
    print("  MYM LOGIC LLC | 3-coverse | AbbGentics")
    print("=" * 60)
    print()
    asyncio.run(run())
