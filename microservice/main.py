from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
import json
import os
import subprocess
import tempfile
import uuid

app = FastAPI(
    title="API de Processamento - MonitoraSom",
    description="Microsserviço responsável pelo processamento de dados e análise de áudio por IA em Python.",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Definição de formatos aceitos para conversão de vídeo
FORMATOS_PERMITIDOS = [
    "video/mp4",
    "video/x-msvideo",
    "video/quicktime",
    "video/x-matroska",
]
EXTENSOES_PERMITIDAS = [".mp4", ".avi", ".mov", ".mkv"]

# Formatos aceitos diretamente pelo agente de IA
EXTENSOES_AUDIO_IA = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".flac": "audio/flac",
    ".webm": "audio/webm",
}
LIMITE_BYTES_DIRETO = 12 * 1024 * 1024  # 12 MB


class AnaliseAudioOutput(BaseModel):
    titulo: str = Field(
        description="Título curto, claro e descritivo em português do Brasil (máximo 70 caracteres), sem aspas e sem extensão de arquivo."
    )
    descricao: str = Field(
        description=(
            "Descrição completa e detalhada em português do Brasil sobre o conteúdo do áudio: "
            "sons principais, espécies/fontes sonoras ou falas identificadas, ambiente acústico, "
            "ruídos de fundo e variações perceptíveis ao longo da gravação."
        )
    )


PROMPT_ANALISE_AUDIO = """
Você é um agente especialista em análise acústica e monitoramento sonoro da plataforma MonitoraSom.
Ouça atentamente o áudio enviado e retorne um JSON válido em português do Brasil contendo:

1. "titulo": um título curto, natural e descritivo resumindo o conteúdo principal do áudio (máximo de 70 caracteres, sem aspas e sem extensão de arquivo).
2. "descricao": uma descrição completa, organizada e informativa de tudo o que ocorre no áudio, abordando:
   - Os sons principais identificados (vocalizações de animais/aves, instrumentos, vozes, motores, alertas ou outros eventos acústicos);
   - Caso exista fala humana, resuma claramente o tema ou os trechos principais ditos;
   - Características do ambiente sonoro (natureza, área urbana, interno, estúdio, etc.), ruídos de fundo e qualidade da gravação;
   - Mudanças ou padrões perceptíveis ao longo do tempo.

Baseie-se apenas no que realmente está presente no áudio, sem inventar informações.
""".strip()


@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "API de processamento FastAPI rodando com sucesso!",
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/api/converter")
async def converter_video(arquivo: UploadFile = File(...)):
    if not arquivo.filename:
        raise HTTPException(status_code=400, detail="Nenhum arquivo foi enviado.")

    nome_seguro = os.path.basename(arquivo.filename)
    extensao = os.path.splitext(nome_seguro)[1].lower()
    if extensao not in EXTENSOES_PERMITIDAS:
        raise HTTPException(
            status_code=415,
            detail=f"Formato não suportado. Use vídeos do tipo: {', '.join(EXTENSOES_PERMITIDAS)}",
        )

    if arquivo.content_type not in FORMATOS_PERMITIDOS:
        raise HTTPException(
            status_code=415,
            detail="O conteúdo enviado não é um formato de vídeo válido.",
        )

    temp_id = uuid.uuid4().hex
    nome_base = os.path.splitext(nome_seguro)[0]
    caminho_video = os.path.join(tempfile.gettempdir(), f"vid_{temp_id}{extensao}")
    caminho_audio = os.path.join(tempfile.gettempdir(), f"aud_{temp_id}.mp3")

    with open(caminho_video, "wb") as buffer:
        buffer.write(await arquivo.read())

    try:
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                caminho_video,
                "-vn",
                "-ar",
                "44100",
                "-ac",
                "2",
                "-b:a",
                "192k",
                caminho_audio,
            ],
            check=True,
            stderr=subprocess.PIPE,
        )
    except subprocess.CalledProcessError:
        if os.path.exists(caminho_video):
            os.remove(caminho_video)
        raise HTTPException(
            status_code=422,
            detail="O arquivo de vídeo está corrompido ou é ilegível para conversão.",
        )

    if os.path.exists(caminho_video):
        os.remove(caminho_video)

    return FileResponse(
        caminho_audio, media_type="audio/mpeg", filename=f"{nome_base}.mp3"
    )


def _preparar_audio_para_ia(
    conteudo: bytes, extensao: str, content_type: str | None
) -> tuple[bytes, str]:
    """Garante formato de áudio suportado e tamanho compacto usando FFmpeg quando necessário."""
    precisa_converter = (
        extensao in EXTENSOES_PERMITIDAS
        or extensao not in EXTENSOES_AUDIO_IA
        or len(conteudo) > LIMITE_BYTES_DIRETO
    )

    if not precisa_converter:
        mime = EXTENSOES_AUDIO_IA.get(extensao) or content_type or "audio/mpeg"
        return conteudo, mime

    temp_id = uuid.uuid4().hex
    caminho_entrada = os.path.join(
        tempfile.gettempdir(), f"ia_in_{temp_id}{extensao or '.bin'}"
    )
    caminho_saida = os.path.join(tempfile.gettempdir(), f"ia_out_{temp_id}.mp3")

    try:
        with open(caminho_entrada, "wb") as f:
            f.write(conteudo)

        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                caminho_entrada,
                "-vn",
                "-ar",
                "16000",
                "-ac",
                "1",
                "-b:a",
                "64k",
                caminho_saida,
            ],
            check=True,
            stderr=subprocess.PIPE,
        )

        with open(caminho_saida, "rb") as f:
            return f.read(), "audio/mpeg"
    except subprocess.CalledProcessError as exc:
        raise HTTPException(
            status_code=422,
            detail="Não foi possível preparar o arquivo de mídia para análise da IA.",
        ) from exc
    finally:
        for caminho in (caminho_entrada, caminho_saida):
            if os.path.exists(caminho):
                os.remove(caminho)


@app.post("/api/analisar-audio")
async def analisar_audio(arquivo: UploadFile = File(...)):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY não configurada no arquivo .env do projeto.",
        )

    if not arquivo.filename:
        raise HTTPException(status_code=400, detail="Nenhum arquivo foi enviado.")

    conteudo_original = await arquivo.read()
    if not conteudo_original:
        raise HTTPException(status_code=400, detail="O arquivo enviado está vazio.")

    extensao = os.path.splitext(os.path.basename(arquivo.filename))[1].lower()
    audio_bytes, mime_type = _preparar_audio_para_ia(
        conteudo_original, extensao, arquivo.content_type
    )

    modelo = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=modelo,
            contents=[
                types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
                PROMPT_ANALISE_AUDIO,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=AnaliseAudioOutput,
                temperature=0.3,
            ),
        )

        if not response.text:
            raise HTTPException(
                status_code=502,
                detail="A IA retornou uma resposta vazia para este áudio.",
            )

        dados = json.loads(response.text)
        titulo = str(dados.get("titulo", "")).strip()
        descricao = str(dados.get("descricao", "")).strip()

        if not titulo or not descricao:
            raise HTTPException(
                status_code=502,
                detail="A IA não retornou título e descrição completos.",
            )

        return {
            "titulo": titulo[:120],
            "descricao": descricao,
            "modelo": modelo,
        }
    except HTTPException:
        raise
    except Exception as exc:
        print(f"Erro ao analisar áudio com Gemini: {exc}")
        raise HTTPException(
            status_code=502,
            detail=f"Falha ao processar análise com a IA: {str(exc)}",
        ) from exc