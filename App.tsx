import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLiveAPI } from './hooks/useLiveAPI';
import Visualizer from './components/Visualizer';
import { BASE_SYSTEM_INSTRUCTION, INTRO_TEXT, PERSONAS } from './constants';
import { Persona } from './types';
import { extractTextFromPdf } from './utils/pdf-utils';
import { Mic, Square, Upload, FileText, AlertCircle, Settings, Briefcase, UserCircle, X, MessageSquare, Loader2 } from 'lucide-react';

const App: React.FC = () => {
  const [cvText, setCvText] = useState<string>('');
  const [cvFileName, setCvFileName] = useState<string>('');
  
  const [jobText, setJobText] = useState<string>('');
  const [jobFileName, setJobFileName] = useState<string>('');

  const [selectedPersona, setSelectedPersona] = useState<Persona>('hiring_manager');
  const [isSidebarOpen, setSidebarOpen] = useState(true);
  const [showTranscript, setShowTranscript] = useState(true);

  // File processing state
  const [isProcessingFile, setIsProcessingFile] = useState(false);

  // Drag states
  const [isDraggingCv, setIsDraggingCv] = useState(false);
  const [isDraggingJob, setIsDraggingJob] = useState(false);

  // Transcript Auto-scroll
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Combine base instruction with CV, Job Context, and Persona
  const systemInstruction = useMemo(() => {
    let instruction = BASE_SYSTEM_INSTRUCTION;

    // Add Persona Specifics
    instruction += `\n\n[CURRENT INTERVIEWER PERSONA]\n${PERSONAS[selectedPersona]}`;

    // Add Job Description / Company Context
    if (jobText) {
      instruction += `\n\n[TARGET JOB DESCRIPTION & COMPANY CONTEXT]\n${jobText}\n\nINSTRUCTION: Use the context above to ask specific questions about the user's understanding of the role and company. Verify if their experience aligns with these specific requirements.`;
    }

    // Add CV Context
    if (cvText) {
      instruction += `\n\n[CANDIDATE CV]\n${cvText}\n\nINSTRUCTION: You are now in MOCK INTERVIEW MODE. Use the CV information above to conduct a realistic interview.`;
    } else if (jobText) {
      instruction += `\n\nINSTRUCTION: You are in MOCK INTERVIEW MODE based on the Job Description provided.`;
    }

    return instruction;
  }, [cvText, jobText, selectedPersona]);

  const { connect, disconnect, connectionState, volume, messages } = useLiveAPI({
    systemInstruction
  });

  const isConnected = connectionState === 'connected';
  const isConnecting = connectionState === 'connecting';
  const isError = connectionState === 'error';

  const handleFileRead = async (file: File, setText: (s: string) => void, setName: (s: string) => void) => {
    setIsProcessingFile(true);
    setName(file.name); // Set name immediately for UX
    
    try {
        let text = '';
        if (file.type === 'application/pdf') {
            text = await extractTextFromPdf(file);
        } else {
            // Default to text reading for .txt, .md, .json, etc.
            text = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (event) => resolve(event.target?.result as string);
                reader.onerror = (error) => reject(error);
                reader.readAsText(file);
            });
        }
        setText(text);
    } catch (err) {
        console.error(err);
        alert(`Failed to read file: ${file.name}. Please ensure it is a valid text or PDF file.`);
        setName(''); // Reset name on error
        setText('');
    } finally {
        setIsProcessingFile(false);
    }
  };

  const handleCvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileRead(file, setCvText, setCvFileName);
  };

  const handleJobUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileRead(file, setJobText, setJobFileName);
  };

  // Drag Handlers
  const handleDragOver = (e: React.DragEvent, setIsDragging: (v: boolean) => void) => {
    e.preventDefault();
    if (!isConnected) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent, setIsDragging: (v: boolean) => void) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (
    e: React.DragEvent, 
    setIsDragging: (v: boolean) => void,
    setText: (s: string) => void, 
    setName: (s: string) => void
  ) => {
    e.preventDefault();
    setIsDragging(false);
    if (isConnected) return;
    
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileRead(file, setText, setName);
  };

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, showTranscript]);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col md:flex-row overflow-hidden">
      
      {/* Sidebar / Config Panel */}
      <div className={`
        ${isSidebarOpen ? 'w-full md:w-96' : 'w-0 hidden'} 
        transition-all duration-300 bg-gray-900 border-r border-gray-800 flex flex-col h-screen overflow-y-auto z-20
      `}>
        <div className="p-6 border-b border-gray-800">
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-teal-400">
            {INTRO_TEXT.title}
          </h1>
          <p className="text-sm text-gray-400 mt-2">{INTRO_TEXT.description}</p>
        </div>

        <div className="p-6 space-y-8 flex-1">
          
          {/* Persona Selection */}
          <div className="space-y-3">
             <label className="flex items-center text-sm font-medium text-blue-300">
                <UserCircle className="w-4 h-4 mr-2" />
                Interviewer Persona
             </label>
             <div className="grid grid-cols-1 gap-2">
                {(Object.keys(PERSONAS) as Persona[]).map((persona) => (
                  <button
                    key={persona}
                    onClick={() => setSelectedPersona(persona)}
                    disabled={isConnected}
                    className={`
                      px-4 py-3 rounded-lg text-left text-sm transition-all border
                      ${selectedPersona === persona 
                        ? 'bg-blue-900/40 border-blue-500/50 text-blue-100 shadow-sm' 
                        : 'bg-gray-800/50 border-transparent text-gray-400 hover:bg-gray-800 hover:border-gray-700'}
                      ${isConnected ? 'opacity-50 cursor-not-allowed' : ''}
                    `}
                  >
                    <div className="font-semibold capitalize mb-0.5">{persona.replace('_', ' ')}</div>
                    <div className="text-xs opacity-70 line-clamp-2">
                        {persona === 'hr_recruiter' && "Focus on culture fit & background."}
                        {persona === 'hiring_manager' && "Focus on results & problem solving."}
                        {persona === 'team_lead' && "Focus on collaboration & execution."}
                    </div>
                  </button>
                ))}
             </div>
          </div>

          <hr className="border-gray-800" />

          {/* CV Upload Section */}
          <div>
            <label className="flex items-center justify-between text-sm font-medium text-gray-300 mb-2">
                <div className="flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Your CV
                </div>
                {cvText && !isConnected && (
                    <button 
                        onClick={() => { setCvText(''); setCvFileName(''); }}
                        className="text-xs text-red-400 hover:text-red-300 flex items-center"
                    >
                        <X className="w-3 h-3 mr-1" /> Clear
                    </button>
                )}
            </label>
            <div className="space-y-3">
                <div className="relative group">
                    <input 
                        type="file" 
                        accept=".txt,.md,.json,.pdf" 
                        onChange={handleCvUpload}
                        className="hidden"
                        id="cv-upload"
                        disabled={isConnected || isProcessingFile}
                    />
                    <label 
                        htmlFor="cv-upload"
                        onDragOver={(e) => handleDragOver(e, setIsDraggingCv)}
                        onDragLeave={(e) => handleDragLeave(e, setIsDraggingCv)}
                        onDrop={(e) => handleDrop(e, setIsDraggingCv, setCvText, setCvFileName)}
                        className={`
                            flex flex-col items-center justify-center w-full px-4 py-4 border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200
                            ${(isConnected || isProcessingFile)
                                ? 'border-gray-700 opacity-50 cursor-not-allowed bg-gray-900' 
                                : isDraggingCv 
                                    ? 'border-blue-500 bg-blue-900/20 shadow-[0_0_15px_rgba(59,130,246,0.15)] scale-[1.02]' 
                                    : 'border-gray-700 hover:border-blue-500 hover:bg-gray-800/50 bg-gray-900/50'
                            }
                        `}
                    >
                        <Upload className={`w-5 h-5 mb-2 ${isDraggingCv ? 'text-blue-400' : 'text-gray-400'}`} />
                        <span className={`text-xs ${isDraggingCv ? 'text-blue-300' : 'text-gray-400'}`}>
                            {isDraggingCv ? 'Drop file here' : 'PDF, TXT, MD or JSON'}
                        </span>
                    </label>
                </div>
                <textarea
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-xs text-gray-300 focus:ring-1 focus:ring-blue-500 outline-none resize-none h-24"
                    placeholder="Or paste CV text here..."
                    value={cvText}
                    onChange={(e) => { setCvText(e.target.value); setCvFileName('Manual Input'); }}
                    disabled={isConnected}
                />
                {cvFileName && (
                    <div className="flex items-center text-green-400 text-xs bg-green-900/20 p-2 rounded justify-between">
                        <span className="truncate flex items-center">
                            {isProcessingFile && cvText === '' && <Loader2 className="w-3 h-3 mr-2 animate-spin" />}
                            {cvFileName}
                        </span>
                    </div>
                )}
            </div>
          </div>

          {/* Job Description Upload Section */}
          <div>
            <label className="flex items-center justify-between text-sm font-medium text-gray-300 mb-2">
                <div className="flex items-center">
                    <Briefcase className="w-4 h-4 mr-2" />
                    Job Description / Research
                </div>
                 {jobText && !isConnected && (
                    <button 
                        onClick={() => { setJobText(''); setJobFileName(''); }}
                        className="text-xs text-red-400 hover:text-red-300 flex items-center"
                    >
                        <X className="w-3 h-3 mr-1" /> Clear
                    </button>
                )}
            </label>
            <div className="space-y-3">
                <div className="relative group">
                    <input 
                        type="file" 
                        accept=".txt,.md,.json,.pdf" 
                        onChange={handleJobUpload}
                        className="hidden"
                        id="job-upload"
                        disabled={isConnected || isProcessingFile}
                    />
                    <label 
                        htmlFor="job-upload"
                        onDragOver={(e) => handleDragOver(e, setIsDraggingJob)}
                        onDragLeave={(e) => handleDragLeave(e, setIsDraggingJob)}
                        onDrop={(e) => handleDrop(e, setIsDraggingJob, setJobText, setJobFileName)}
                        className={`
                            flex flex-col items-center justify-center w-full px-4 py-4 border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200
                            ${(isConnected || isProcessingFile)
                                ? 'border-gray-700 opacity-50 cursor-not-allowed bg-gray-900' 
                                : isDraggingJob 
                                    ? 'border-blue-500 bg-blue-900/20 shadow-[0_0_15px_rgba(59,130,246,0.15)] scale-[1.02]' 
                                    : 'border-gray-700 hover:border-blue-500 hover:bg-gray-800/50 bg-gray-900/50'
                            }
                        `}
                    >
                        <Upload className={`w-5 h-5 mb-2 ${isDraggingJob ? 'text-blue-400' : 'text-gray-400'}`} />
                        <span className={`text-xs ${isDraggingJob ? 'text-blue-300' : 'text-gray-400'}`}>
                            {isDraggingJob ? 'Drop file here' : 'PDF, TXT, MD or JSON'}
                        </span>
                    </label>
                </div>
                <textarea
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-xs text-gray-300 focus:ring-1 focus:ring-blue-500 outline-none resize-none h-24"
                    placeholder="Paste Job Description or Company info..."
                    value={jobText}
                    onChange={(e) => { setJobText(e.target.value); setJobFileName('Manual Input'); }}
                    disabled={isConnected}
                />
                 {jobFileName && (
                    <div className="flex items-center text-green-400 text-xs bg-green-900/20 p-2 rounded justify-between">
                         <span className="truncate flex items-center">
                            {isProcessingFile && jobText === '' && <Loader2 className="w-3 h-3 mr-2 animate-spin" />}
                            {jobFileName}
                        </span>
                    </div>
                )}
            </div>
          </div>

        </div>

        <div className="p-6 border-t border-gray-800 text-xs text-gray-500">
             Powered by Gemini 2.5 Live API
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative h-screen">
        
        {/* Toggle Sidebar Button (Mobile/Desktop) */}
        <button 
            onClick={() => setSidebarOpen(!isSidebarOpen)}
            className="absolute top-4 left-4 z-10 p-2 bg-gray-800 rounded-full hover:bg-gray-700 text-gray-300 md:hidden"
        >
            <Settings className="w-5 h-5" />
        </button>

        {/* Toggle Transcript Button */}
        <button 
             onClick={() => setShowTranscript(!showTranscript)}
             className={`
                absolute top-4 right-4 z-10 p-2 rounded-full hover:bg-gray-700 text-gray-300 transition-colors
                ${showTranscript ? 'bg-blue-900/50 text-blue-200' : 'bg-gray-800'}
             `}
             title="Toggle Transcript"
        >
             <MessageSquare className="w-5 h-5" />
        </button>

        <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-12 relative overflow-hidden">
            
            {/* Status Indicator */}
            <div className={`
                absolute top-8 transition-all duration-300 flex items-center space-x-2
                ${showTranscript ? 'right-20 md:right-24' : 'right-1/2 translate-x-1/2 md:translate-x-0 md:right-8'}
            `}>
                <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                <span className="text-sm font-medium text-gray-300 uppercase tracking-wider">
                    {connectionState}
                </span>
            </div>

            {/* Error Message */}
            {isError && (
                <div className="absolute top-20 bg-red-900/50 border border-red-500/50 text-red-200 px-4 py-2 rounded-lg flex items-center mb-8 z-20">
                    <AlertCircle className="w-5 h-5 mr-2" />
                    Connection Error. Please check API Key or refresh.
                </div>
            )}

            {/* Visualizer & Controls Container */}
            <div className={`
                flex-1 w-full flex flex-col items-center justify-center transition-all duration-500
                ${showTranscript ? 'h-1/2' : 'h-full'}
            `}>
                <div className="w-full max-w-3xl mb-8 relative group">
                    <Visualizer volume={volume} active={isConnected} />
                    
                    {!isConnected && !isConnecting && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="text-center">
                                <div className="text-xl font-medium text-gray-200 mb-2">
                                    Ready to interview with {selectedPersona.replace('_', ' ')}
                                </div>
                                <div className="text-gray-500 text-sm font-light">
                                    {(cvText || jobText) ? "Materials Loaded" : "Conversation Mode (No materials)"}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Control Tray */}
                <div className="flex items-center space-x-6">
                    {!isConnected ? (
                        <button
                            onClick={connect}
                            disabled={isConnecting}
                            className={`
                                flex items-center justify-center w-16 h-16 rounded-full shadow-lg shadow-blue-900/20 transition-all transform hover:scale-105
                                ${isConnecting ? 'bg-gray-700 cursor-wait' : 'bg-blue-600 hover:bg-blue-500'}
                            `}
                        >
                            {isConnecting ? (
                                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                <Mic className="w-8 h-8 text-white" />
                            )}
                        </button>
                    ) : (
                        <button
                            onClick={disconnect}
                            className="flex items-center justify-center w-16 h-16 rounded-full bg-red-600 hover:bg-red-500 shadow-lg shadow-red-900/20 transition-all transform hover:scale-105"
                        >
                            <Square className="w-6 h-6 text-white fill-current" />
                        </button>
                    )}
                </div>
                
                <p className="mt-8 text-gray-500 text-sm font-light">
                    {isConnected 
                        ? "Listening..." 
                        : "Ensure microphone permission is allowed."}
                </p>
            </div>

            {/* Transcript Panel */}
            <div className={`
                w-full max-w-3xl bg-gray-900/80 backdrop-blur-md border border-gray-800 rounded-t-2xl flex flex-col transition-all duration-500 ease-in-out absolute bottom-0 shadow-2xl
                ${showTranscript ? 'h-[40%] translate-y-0 opacity-100' : 'h-0 translate-y-full opacity-0'}
            `}>
                <div className="px-6 py-3 border-b border-gray-800 flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Live Transcript</span>
                    <button onClick={() => setShowTranscript(false)} className="text-gray-500 hover:text-gray-300">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto p-6 space-y-4 font-light text-sm">
                    {messages.length === 0 && (
                        <div className="text-center text-gray-600 italic mt-8">
                            Conversation history will appear here...
                        </div>
                    )}
                    {messages.map((msg) => (
                        <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`
                                max-w-[80%] rounded-2xl px-4 py-2 
                                ${msg.role === 'user' 
                                    ? 'bg-blue-600 text-white rounded-br-none' 
                                    : 'bg-gray-800 text-gray-200 rounded-bl-none'}
                            `}>
                                <p>{msg.text}</p>
                            </div>
                        </div>
                    ))}
                    <div ref={transcriptEndRef} />
                </div>
            </div>

        </div>
      </div>
    </div>
  );
};

export default App;