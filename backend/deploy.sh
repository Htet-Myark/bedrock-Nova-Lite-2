#!/bin/bash
# deploy.sh — packages and deploys the Lambda function
# Prerequisites: AWS CLI configured, copy backend/.env.example to backend/.env and fill in values

# Load environment variables from .env if it exists
if [ -f "$(dirname "$0")/.env" ]; then
    set -a
    source "$(dirname "$0")/.env"
    set +a
fi

FUNCTION_NAME="${FUNCTION_NAME:-bedrock-chatbot}"
REGION="${REGION:-us-east-1}"
RUNTIME="python3.12"
HANDLER="lambda_function.handler"

if [ -z "$ROLE_ARN" ]; then
    echo "Error: ROLE_ARN is not set. Copy backend/.env.example to backend/.env and fill in your values."
    exit 1
fi

echo "📦 Installing dependencies..."
pip install -r requirements.txt -t ./package --quiet

echo "🗜️  Zipping package..."
cp lambda_function.py ./package/
cd package && zip -r ../function.zip . -q && cd ..
rm -rf ./package

# Check if function exists
if aws lambda get-function --function-name $FUNCTION_NAME --region $REGION > /dev/null 2>&1; then
    echo "🔄 Updating existing Lambda function..."
    aws lambda update-function-code \
        --function-name $FUNCTION_NAME \
        --zip-file fileb://function.zip \
        --region $REGION
else
    echo "🚀 Creating new Lambda function..."
    aws lambda create-function \
        --function-name $FUNCTION_NAME \
        --runtime $RUNTIME \
        --role $ROLE_ARN \
        --handler $HANDLER \
        --timeout 60 \
        --memory-size 256 \
        --zip-file fileb://function.zip \
        --region $REGION

    echo ""
    echo "🔗 Creating Function URL (required for streaming)..."
    aws lambda create-function-url-config \
        --function-name $FUNCTION_NAME \
        --auth-type NONE \
        --invoke-mode RESPONSE_STREAM \
        --region $REGION

    # Allow public access to Function URL
    aws lambda add-permission \
        --function-name $FUNCTION_NAME \
        --statement-id FunctionURLAllowPublicAccess \
        --action lambda:InvokeFunctionUrl \
        --principal "*" \
        --function-url-auth-type NONE \
        --region $REGION
fi

echo ""
echo "✅ Done! Get your Function URL with:"
echo "   aws lambda get-function-url-config --function-name $FUNCTION_NAME --region $REGION"
echo ""
echo "📋 Don't forget to update frontend/.env with the URL!"
