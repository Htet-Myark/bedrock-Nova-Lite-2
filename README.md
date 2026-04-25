# Bedrock Chatbot — React + Python Lambda + AWS Bedrock

## Stack
- **Frontend**: React + Vite (streaming SSE)
- **Backend**: Python 3.12 Lambda with Function URL (RESPONSE_STREAM mode)
- **AI**: AWS Bedrock — Nova Lite 2
- **Auth**: IAM Role (no API keys in code)

---

## Prerequisites
- AWS CLI configured (`aws configure`)
- Node.js 18+, Python 3.12+
- Bedrock model access enabled in your AWS account:
  - Go to **AWS Console → Bedrock → Model Access**
  - Choose what model u want and copy model id , for me I use nova lite 2 , wanted to use claude but need to submit usecase lah

---

## Step 1 — IAM Role Setup

Create a role for Lambda with the included policy:

```bash
# Create role
aws iam create-role \
  --role-name bedrock-chatbot-role \
  --assume-role-policy-document '{
    "Version":"2012-10-17",
    "Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]
  }'

# Attach Bedrock + CloudWatch policy
aws iam put-role-policy \
  --role-name bedrock-chatbot-role \
  --policy-name BedrockAccess \
  --policy-document file://backend/iam-policy.json
```

---

## Step 2 — Deploy Lambda

```bash
cd backend

# Edit deploy.sh — replace YOUR_ACCOUNT_ID with your actual AWS account ID
nano deploy.sh

chmod +x deploy.sh
./deploy.sh
```

The script will print your **Function URL** at the end. Copy it.

---

## Step 3 — Configure Frontend

```bash
cd frontend
cp .env.example .env
# Edit .env and paste your Lambda Function URL
nano .env
```

---

## Step 4 — Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

---

## Deploy Frontend (optional)

```bash
npm run build
# dist/ folder → deploy to Netlify, Vercel, or S3 static hosting
```

---

## How Streaming Works

1. React sends `POST` to Lambda Function URL with conversation history
2. Lambda calls `bedrock.converse_stream()` 
3. Response streams back as **Server-Sent Events (SSE)**: `data: {"text": "..."}`
4. React reads chunks via `response.body.getReader()` and appends to the last message
5. Blinking cursor shows while streaming, disappears when done

---

