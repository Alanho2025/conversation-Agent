# 🎙️ Ace: AI Interview Coach

**Your personal, real-time AI partner for English speaking practice and job interview preparation.**

> **For HR & Recruiters:** This application demonstrates the cutting-edge capabilities of **Multimodal AI (Gemini 2.5)** in recruitment. It simulates realistic, low-latency voice interviews, parsing candidate CVs and Job Descriptions on the fly to conduct structured, context-aware assessments. It bridges the gap between static resume screening and live human interaction.

---

## 🌟 What is Ace?

**Ace** is a web application that transforms your browser into a virtual interview room. Instead of typing text, you talk to the AI just like you would on a phone call. 

It reads your uploaded **CV (PDF)** and the **Job Description**, selects a specific interviewer persona (like a Hiring Manager), and conducts a mock interview tailored specifically to your background.

### 🎯 Key Features

*   **🗣️ Real-time Voice Conversation**
    *   Powered by the **Gemini Live API**, offering ultra-low latency.
    *   No "Submit" buttons—just speak naturally, and the AI responds instantly.
    *   **Visualizer:** A real-time audio wave animation provides visual feedback when the AI is listening or speaking.

*   **📄 Context-Aware Intelligence**
    *   **PDF & Text Support:** Drag and drop your actual CV (.pdf, .txt) and the Job Description.
    *   **RAG-Lite:** The system analyzes your documents locally and injects them into the AI's context, ensuring questions are relevant to *your* experience.

*   **🎭 Dynamic Interviewer Personas**
    *   **HR Recruiter:** Focuses on soft skills, culture fit, and background checks.
    *   **Hiring Manager:** Digs deep into specific achievements, problem-solving, and results.
    *   **Team Lead:** Focuses on collaboration, daily workflows, and technical execution.

*   **📝 Live Transcript**
    *   See a real-time text log of the conversation to review your answers and the interviewer's questions.

---

## 🏗️ Architecture Overview

Ace is built as a **Client-Side Single Page Application (SPA)**. It leverages modern browser APIs to handle complex audio processing without needing a heavy backend server.

### High-Level Data Flow

```mermaid
graph TD
    User[👤 User] -- "Microphone (Voice)" --> WebAudio[🔊 Web Audio API]
    Files[📄 CV / Job PDF] -- "PDF.js" --> TextExtract[📝 Text Context]
    
    subgraph Browser Client
        WebAudio -- "PCM Encoding (16kHz)" --> WebSocket[🔌 Secure WebSocket]
        TextExtract --> WebSocket
        Visualizer[📊 Visualizer UI]
    end

    subgraph Cloud
        WebSocket <--> Gemini[🧠 Google Gemini 2.5 Live API]
    end

    Gemini -- "Raw PCM Audio Stream" --> WebSocket
    WebSocket -- "Decoding" --> WebAudio
    WebAudio -- "Speakers" --> User
```

### Technical Breakdown
1.  **Audio Input (Input Stream):** The app captures microphone audio using the browser's `MediaStream` API.
2.  **Audio Processing:** Raw audio is downsampled to 16kHz PCM (Pulse Code Modulation) in the browser using a `ScriptProcessor` or `AudioWorklet`.
3.  **Communication:** Audio chunks are streamed bi-directionally via a secure WebSocket connection to Google's Gemini Live servers.
4.  **Audio Output (Output Stream):** The AI's response arrives as raw PCM chunks, which are decoded into an `AudioBuffer` and played back immediately for a seamless effect.
5.  **Context Injection:** When a file is uploaded, `PDF.js` extracts the text client-side. This text is sent as a "System Instruction" to the model before the session starts, priming the AI with the interview context.

---

## 🚀 How to Use

### For Beginners
1.  **Open the App:** You will see the main dashboard.
2.  **Upload Materials (Optional):** 
    *   Drag your **CV (PDF)** into the "Your CV" box.
    *   Drag a Job Description into the bottom box.
    *   *Note: If you don't upload anything, the AI will just practice casual English conversation with you.*
3.  **Choose Your Interviewer:** Select a persona from the left sidebar (e.g., "Hiring Manager").
4.  **Start:** Click the large **Blue Microphone** button.
5.  **Speak:** Say "Hello" to start. The AI will interview you based on your files.
6.  **Review:** Use the **Transcript** button (bottom right) to see what was said.

### For HR Professionals evaluating this tool
*   **Test the Parsing:** Upload a real (anonymized) resume to see how the AI picks up on specific skills.
*   **Test the Persona:** Notice how the *Recruiter* persona asks about "Why us?" whereas the *Hiring Manager* asks "How did you solve X problem?".
*   **Check Latency:** Observe how quickly the AI interprets speech and interrupts naturally if you cut it off.

---

## 🛠️ Technology Stack

*   **Frontend Framework:** React 19
*   **Styling:** Tailwind CSS (Responsive & Dark Mode)
*   **AI Model:** Google Gemini 2.5 Flash (via `@google/genai` SDK)
*   **Audio Protocol:** WebSocket + Raw PCM (16kHz Input / 24kHz Output)
*   **Document Processing:** `pdfjs-dist` (Client-side PDF parsing)
*   **Build System:** ES Modules (ESM) via CDN (No complex bundler required for this demo)

---

## 💻 Setup & Installation

To run this project locally on your machine:

1.  **Clone the repository**
    ```bash
    git clone https://github.com/your-username/ace-interview-coach.git
    cd ace-interview-coach
    ```

2.  **API Key Configuration**
    *   You need a Google Gemini API Key.
    *   Create a `.env` file or strictly set the environment variable. 
    *   *Note: For this specific demo structure, you might need to insert the key into the code or use a local dev server that injects `process.env.API_KEY`.*

3.  **Run the application**
    Since this project uses modern ES modules and CDNs, you don't strictly need `npm install` to build it, but you do need a local server to avoid CORS issues.
    
    **Using Node.js / NPX:**
    ```bash
    npx http-server .
    ```
    
    **Using Python:**
    ```bash
    python3 -m http.server 8000
    ```

4.  **Open in Browser**
    Navigate to `http://localhost:8000` (or the port shown in your terminal).

---

**Author:** [Your Name]  
*Frontend Engineer & AI Enthusiast*  
*Built with ❤️ using Google Gemini API*
