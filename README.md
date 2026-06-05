# Inmosync - Telegram Voice Ingestor

Automation workflow built with [n8n](https://n8n.io/) that transforms voice messages from Telegram into structured customer data stored in Firebase Firestore.

## Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           TELEGRAM VOICE INGESTOR                           │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────┐    ┌──────────────────────────────────────────┐
│ 📱 Escuchar Nuevo Lead  │───▶│ 📥 Descargar Binario (Audio)             │
│ (Telegram Trigger)      │    │ Gets voice file_id from message          │
└─────────────────────────┘    └──────────────────────────────────────────┘
                                      │
                                      ▼
                    ┌──────────────────────────────────────────┐
                    │ ⚙️ Normalizar Formato (.ogg)             │
                    │ Forces filename: audio_agente.ogg        │
                    └──────────────────────────────────────────┘
                                      │
                                      ▼
                    ┌──────────────────────────────────────────┐
                    │ 🗣️ Groq: Transcribir (Whisper-v3)        │
                    │ POST /audio/transcriptions               │
                    │ Model: whisper-large-v3                  │
                    └──────────────────────────────────────────┘
                                      │
                                      ▼
                    ┌──────────────────────────────────────────┐
                    │ 🧠 Llama 3.3: Extraer JSON Estricto      │
                    │ POST /chat/completions                   │
                    │ Extracts: nombre, presupuesto, interes,  │
                    │          accion_requerida                 │
                    └──────────────────────────────────────────┘
                                      │
                                      ▼
                    ┌──────────────────────────────────────────┐
                    │ 🧹 Parsear Estructura de Datos           │
                    │ JSON.parse(rawContent)                   │
                    └──────────────────────────────────────────┘
                                      │
                                      ▼
                    ┌──────────────────────────────────────────┐
                    │ 💾 Guardado en DB (Firestore)            │
                    │ Collection: clientes                     │
                    │ Project: score-leads-36418               │
                    └──────────────────────────────────────────┘
```

## Node-by-Node Explanation

| # | Node | Description |
|---|------|-------------|
| 1 | **📱 Escuchar Nuevo Lead (TG)** | Telegram Trigger that listens for `message` updates. Webhook-based. |
| 2 | **📥 Descargar Binario (Audio)** | Uses `telegram.file` resource to download the voice message binary data using `message.voice.file_id`. |
| 3 | **⚙️ Normalizar Formato (.ogg)** | Code node that forces the binary file name to `audio_agente.ogg` ensuring consistent format for transcription. |
| 4 | **🗣️ Groq: Transcribir (Whisper-v3)** | HTTP Request to Groq API `/audio/transcriptions` endpoint. Sends multipart audio file. Model: `whisper-large-v3`. |
| 5 | **🧠 Llama 3.3: Extraer JSON Estricto** | HTTP Request to Groq `/chat/completions`. Uses Llama 3.3 to analyze transcription and extract structured JSON with customer data. Returns JSON object with fields: `nombre_cliente`, `presupuesto`, `interes`, `accion_requerida`. |
| 6 | **🧹 Parsear Estructura de Datos** | Code node that extracts `choices[0].message.content` from API response and parses it into a JSON object. |
| 7 | **💾 Guardado en DB (Firestore)** | Saves the parsed data to Google Firebase Firestore `clientes` collection. Fields: `nombre_cliente`, `presupuesto`, `interes`, `accion_requerida`. |

## Extracted Data Schema

```json
{
  "nombre_cliente": "string | null",
  "presupuesto": "number (0 if unknown)",
  "interes": "comprar | alquilar | null",
  "accion_requerida": "string | null"
}
```

## Requirements

- **n8n** instance with:
  - `n8n-nodes-base.telegram` package
  - `n8n-nodes-base.httpRequest` (built-in)
  - `n8n-nodes-base.code` (built-in)
  - `n8n-nodes-base.googleFirebaseCloudFirestore` package
- **Telegram Bot** with webhook configured
- **Groq API** key (for Whisper + Llama models)
- **Firebase** project with Firestore database

## Environment Variables / Credentials

| Service | Credential Type | Purpose |
|---------|-----------------|---------|
| Telegram | `telegramApi` | Bot token for listening and downloading voice files |
| Groq | `httpHeaderAuth` | API key for Whisper transcription and Llama chat |
| Google Firebase | `googleApi` | Service account for Firestore writes |

## Usage

1. Send a voice message to the configured Telegram bot
2. The workflow automatically:
   - Receives the message via webhook
   - Downloads the voice file
   - Transcribes it using Whisper
   - Extracts structured customer data via LLM
   - Stores the result in Firestore

## Notes

- Active status: `false` (enable before use)
- Audio is normalized to `.ogg` format before transcription
- LLM prompt instructs to always return valid JSON with `null` for missing fields
- Firestore collection: `clientes` in project `score-leads-36418`