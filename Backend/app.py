from flask import Flask, request, jsonify
from ollama import chat
from flask_cors import CORS

app = Flask(__name__)
CORS(app, resources={
    r"/chat": {
        "origins": [
            "http://127.0.0.1:5500",
            "http://localhost:5500"
        ]
    }
})

def get_ai_response(prompt):
    response = chat(
        model="qwen2.5-coder:1.5b",
        messages=[
            {"role": "user", "content": prompt}
        ]
    )
    return response.message.content

@app.route("/chat", methods=["POST"])
def chatbot():
    data = request.get_json()
    user_text = data.get("message", "")
    answer = get_ai_response(user_text)

    return jsonify({"response": answer})

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)