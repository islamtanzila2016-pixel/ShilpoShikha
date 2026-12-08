import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  askCraftAi,
  AiChatMessage,
  speakCraftText,
  pauseSpeaking,
  resumeSpeaking,
  stopSpeaking,
  transcribeCraftAudio,
} from '../../services/aiService';
import {
  AudioLines,
  X,
  Send,
  Sparkles,
  Bot,
  User,
  Loader2,
  HelpCircle,
  Lightbulb,
  Mic,
  Volume2,
  VolumeX,
  Radio,
  Square,
  Pause,
  Play,
  MessageSquareText,
} from 'lucide-react';

export const AiChatDrawer: React.FC = () => {
  const {
    isAiDrawerOpen,
    setIsAiDrawerOpen,
    selectedCategory,
    selectedLesson,
    currentUser,
  } = useApp();

  const [inputPrompt, setInputPrompt] = useState('');
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: 'msg-welcome',
      sender: 'ai',
      text: `নমস্কার ${currentUser.banglaName || 'আপনাকে'}! আমি "শিল্পশিখা এআই ভয়েস সহায়িকা"। এখন আপনি মুখে বাংলাতে কথা বলেও প্রশ্ন করতে পারেন (মাইক্রোফোন চাপুন) এবং আমার উত্তর কানে শুনেও শিখতে পারেন (স্পিকার চাপুন)। নকশি কাঁথা, পাট বা হোগলা বুননের বিষয়ে কী জানতে চান?`,
      timestamp: 'এইমাত্র',
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('সহায়িকা পরামর্শ প্রস্তুত করছে...');
  const [chatError, setChatError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [isSpeechLoading, setIsSpeechLoading] = useState(false);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [autoVoiceEnabled, setAutoVoiceEnabled] = useState(true);
  const pendingRequestRef = useRef(false);
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text');
  const [transcriptReady, setTranscriptReady] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceSessionRef = useRef<string | null>(null);
  const recordingStartedAtRef = useRef<number | null>(null);
  // Set when the browser's speech service is unusable (e.g. "network" in Edge / VS Code's browser),
  // so the mic goes straight to recording + server transcription next time.
  const recognitionBrokenRef = useRef(false);
  const discardRecordingRef = useRef(false);
  // Latest recorder starter for the recognition callbacks, which are created only once.
  const startRecorderRef = useRef<() => void>(() => {});
  // Per listening session: did we hear anything, or report an error already?
  const heardRef = useRef(false);
  const reportedRef = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Clean up audio and the microphone when the drawer closes. (Uses refs only: the render that
  // closes the drawer returns before stopRecording is defined.)
  useEffect(() => {
    if (!isAiDrawerOpen) {
      stopSpeaking();
      setPlayingMessageId(null);
      setIsSpeechLoading(false);
      setIsSpeechPaused(false);
      setIsRecording(false);
      if (recordingTimerRef.current !== null) {
        window.clearTimeout(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      try {
        recognitionRef.current?.stop();
      } catch (e) {}
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        discardRecordingRef.current = true;
        mediaRecorderRef.current.stop();
      }
    }
  }, [isAiDrawerOpen]);

  // Setup Web Speech Recognition if available
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'bn-BD'; // Bangla (Bangladesh)

        recognition.onresult = (event: any) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          if (transcript) {
            heardRef.current = true;
            setInputPrompt(transcript);
            setTranscriptReady(true);
          }
        };

        recognition.onstart = () => {
          console.info(JSON.stringify({
            event: 'voice.recognition.start',
            voiceSessionId: voiceSessionRef.current,
          }));
        };
        recognition.onend = () => {
          console.info(JSON.stringify({
            event: 'voice.recognition.complete',
            voiceSessionId: voiceSessionRef.current,
            heardSpeech: heardRef.current,
          }));
          // After a "network" error the recorder has taken over this session; leave it running.
          if (recognitionBrokenRef.current) return;
          setIsRecording(false);
          // Some browsers end the session without a result or an error; say so instead of failing silently.
          if (!heardRef.current && !reportedRef.current) {
            setVoiceNotice('কোনো কথা ধরা যায়নি। মাইক্রোফোন চেপে আবার বলুন, অথবা প্রশ্নটি লিখে পাঠান।');
          }
        };

        recognition.onerror = (event: any) => {
          console.warn('Speech recognition error:', event.error);
          reportedRef.current = true;
          setIsRecording(false);
          if (event.error === 'not-allowed') {
            setVoiceNotice('মাইক্রোফোন ব্যবহারের অনুমতি দেওয়া হয়নি। ব্রাউজারের ঠিকানা বারের লক আইকন থেকে মাইক্রোফোন চালু করুন।');
          } else if (event.error === 'no-speech') {
            setVoiceNotice('কোনো কথা শোনা যায়নি। মাইক্রোফোন চেপে আবার বলুন।');
          } else if (event.error === 'audio-capture') {
            setVoiceNotice('কোনো মাইক্রোফোন পাওয়া যায়নি। মাইক্রোফোন সংযুক্ত আছে কিনা দেখুন।');
          } else if (['network', 'service-not-allowed', 'language-not-supported'].includes(event.error)) {
            // The browser's speech service is not available here: record and transcribe on the server.
            recognitionBrokenRef.current = true;
            setSpeechRecognitionSupported(false);
            setVoiceNotice('ব্রাউজারের কথার সেবা পাওয়া যায়নি। রেকর্ড করে সার্ভারে লেখা তৈরি করা হবে।');
            startRecorderRef.current();
          }
        };

        recognitionRef.current = recognition;
        setSpeechRecognitionSupported(true);
      } else {
        setSpeechRecognitionSupported(false);
      }
    }
  }, []);

  if (!isAiDrawerOpen) return null;

  const quickPrompts = [
    'কাঁথার সেলাই কুঁচকে যাচ্ছে, কী করব?',
    'হোগলা পাতা বুননের আগে কীভাবে নরম করব?',
    'পাটের সুতায় পাকা রঙ করার ঘরোয়া উপায় কী?',
    'পাইকারি বিক্রির জন্য পণ্যের দাম কীভাবে ঠিক করব?',
    'ভরাট ফোঁড় দেওয়ার সময় হুপ কতটা টাইট রাখা জরুরি?',
  ];

  // Start Voice Recording
  const startRecording = async () => {
    voiceSessionRef.current = crypto.randomUUID();
    recordingStartedAtRef.current = performance.now();
    console.info(JSON.stringify({
      event: 'voice.capture.start',
      voiceSessionId: voiceSessionRef.current,
    }));
    setInputPrompt('');
    setTranscriptReady(false);
    setVoiceNotice(null);
    discardRecordingRef.current = false;
    setIsRecording(true);

    // If Web Speech Recognition is available, start it
    if (recognitionRef.current && !recognitionBrokenRef.current) {
      heardRef.current = false;
      reportedRef.current = false;
      try {
        recognitionRef.current.start();
        return;
      } catch (err) {
        console.warn('Recognition start failed, falling back to MediaRecorder', err);
        recognitionBrokenRef.current = true;
        setSpeechRecognitionSupported(false);
      }
    }
    await startMediaRecorder();
  };

  // Fallback: MediaRecorder with Gemini Transcribe (server)
  const startMediaRecorder = async () => {
    setIsRecording(true);
    let stream: MediaStream | undefined;
    try {
      const activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream = activeStream;
      audioChunksRef.current = [];
      const supportedMimeType = typeof MediaRecorder.isTypeSupported === 'function'
        ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
          .find((mimeType) => MediaRecorder.isTypeSupported(mimeType))
        : undefined;
      const mediaRecorder = supportedMimeType
        ? new MediaRecorder(stream, { mimeType: supportedMimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        console.info(JSON.stringify({
          event: 'voice.capture.complete',
          voiceSessionId: voiceSessionRef.current,
          durationMs: recordingStartedAtRef.current === null
            ? null
            : Math.round(performance.now() - recordingStartedAtRef.current),
        }));
        if (recordingTimerRef.current !== null) {
          window.clearTimeout(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        activeStream.getTracks().forEach((track) => track.stop());
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        if (discardRecordingRef.current) return;
        const audioBlob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
        if (!audioBlob.size) {
          setVoiceNotice('কোনো অডিও রেকর্ড হয়নি। আবার বলুন, অথবা প্রশ্নটি লিখুন।');
          return;
        }
        try {
          setIsLoading(true);
          setLoadingLabel('আপনার কথাকে লেখায় রূপান্তর করছে...');
          const transcription = await transcribeCraftAudio(audioBlob);
          if (transcription) {
            console.info(JSON.stringify({
              event: 'voice.transcript.ready',
              voiceSessionId: voiceSessionRef.current,
              characterCount: transcription.length,
            }));
            setInputPrompt(transcription);
            setTranscriptReady(true);
            setVoiceNotice('শোনা কথাটি যাচাই বা সংশোধন করে পাঠান। রেকর্ডিং সংরক্ষণ করা হয় না।');
          } else {
            setVoiceNotice('কথাটি স্পষ্টভাবে ধরা যায়নি। আবার বলুন, অথবা প্রশ্নটি লিখুন।');
          }
        } catch (e) {
          console.error('Transcription error:', e);
          setVoiceNotice(e instanceof Error ? e.message : 'ভয়েস থেকে লেখা তৈরি করা যায়নি। লিখে প্রশ্ন করুন।');
        } finally {
          chunks.length = 0;
          setIsLoading(false);
          setLoadingLabel('সহায়িকা পরামর্শ প্রস্তুত করছে...');
        }
      };
      mediaRecorder.onerror = () => {
        discardRecordingRef.current = true;
        if (recordingTimerRef.current !== null) {
          window.clearTimeout(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        activeStream.getTracks().forEach((track) => track.stop());
        audioChunksRef.current = [];
        setIsRecording(false);
        setVoiceNotice('রেকর্ডিংয়ে সমস্যা হয়েছে। আবার চেষ্টা করুন, অথবা প্রশ্নটি লিখুন।');
      };

      mediaRecorder.start();
      recordingTimerRef.current = window.setTimeout(() => {
        recordingTimerRef.current = null;
        if (mediaRecorder.state === 'recording') {
          setVoiceNotice('৩০ সেকেন্ড রেকর্ডিং হয়েছে। শোনা কথাটি যাচাই করে পাঠান।');
          mediaRecorder.stop();
          setIsRecording(false);
        }
      }, 30_000);
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop());
      console.error('Microphone permission denied or unsupported:', err);
      setIsRecording(false);
      const errorName = err instanceof Error ? err.name : '';
      setVoiceNotice(
        errorName === 'NotAllowedError' || errorName === 'SecurityError'
          ? 'মাইক্রোফোন ব্যবহারের অনুমতি দিন (ব্রাউজারের ঠিকানা বারের লক আইকন থেকে), অথবা প্রশ্নটি লিখুন।'
          : errorName === 'NotFoundError'
            ? 'কোনো মাইক্রোফোন পাওয়া যায়নি। মাইক্রোফোন সংযুক্ত আছে কিনা দেখুন।'
            : 'মাইক্রোফোন চালু করা যায়নি। অনুমতি ও সংযোগ পরীক্ষা করুন, অথবা প্রশ্নটি লিখুন।'
      );
    }
  };
  startRecorderRef.current = () => {
    startMediaRecorder();
  };

  const stopRecording = () => {
    setIsRecording(false);
    if (recordingTimerRef.current !== null) {
      window.clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  // Play Speech Output
  const handlePlayVoice = (msgId: string, text: string) => {
    stopSpeaking();
    setPlayingMessageId(msgId);
    setIsSpeechLoading(true);
    setIsSpeechPaused(false);
    speakCraftText(
      text,
      () => {
        setPlayingMessageId(msgId);
        setIsSpeechLoading(false);
        setIsSpeechPaused(false);
      },
      () => {
        setPlayingMessageId(null);
        setIsSpeechLoading(false);
        setIsSpeechPaused(false);
      },
      (message) => {
        setIsSpeechLoading(false);
        setVoiceNotice(message);
      },
      (message) => setVoiceNotice(message)
    );
  };

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || inputPrompt).trim();
    if (!query || pendingRequestRef.current || isRecording) return;
    pendingRequestRef.current = true;
    if (transcriptReady) {
      console.info(JSON.stringify({
        event: 'voice.transcript.submitted',
        voiceSessionId: voiceSessionRef.current,
        characterCount: query.length,
      }));
    }

    const userMsg: AiChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt('');
    setTranscriptReady(false);
    setChatError(null);
    setLoadingLabel('সহায়িকা পরামর্শ প্রস্তুত করছে...');
    setIsLoading(true);

    try {
      const history = messages.slice(-12).map((m) => ({
        sender: m.sender,
        text: m.text,
      }));

      const result = await askCraftAi(
        query,
        selectedCategory?.nameBn || 'হস্তশিল্প',
        selectedLesson?.titleBn || 'সাধারণ প্রশিক্ষণ',
        history
      );

      const aiMsgId = `msg-${Date.now() + 1}`;
      const aiMsg: AiChatMessage = {
        id: aiMsgId,
        sender: 'ai',
        text: result.reply,
        timestamp: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
        source: result.source,
        model: result.model,
      };

      setMessages((prev) => [...prev, aiMsg]);

      // If autoplay voice is enabled, speak out loud automatically!
      if (autoVoiceEnabled && inputMode === 'voice') {
        handlePlayVoice(aiMsgId, result.reply);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((message) => message.id !== userMsg.id));
      setInputPrompt(query);
      setChatError(
        err instanceof Error
          ? err.message
          : 'এআই সহায়িকার সঙ্গে যোগাযোগ করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      pendingRequestRef.current = false;
      setIsLoading(false);
      setLoadingLabel('সহায়িকা পরামর্শ প্রস্তুত করছে...');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="bg-amber-900 text-white p-4 flex items-center justify-between border-b border-amber-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-700 flex items-center justify-center shadow-inner relative">
              <Sparkles className="w-5 h-5 text-amber-200 animate-pulse" />
              {isRecording && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-ping" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-sm text-amber-50 flex items-center gap-1.5">
                <span>শিল্পশিখা এআই ভয়েস টিউটর</span>
                <span className="bg-amber-700 text-amber-200 text-[10px] font-sans px-1.5 py-0.2 rounded font-semibold">
                  Voice
                </span>
              </h3>
              <p className="text-[11px] text-amber-200">
                {selectedCategory ? `${selectedCategory.nameBn} ভয়েস গাইড` : 'মুখে বলুন ও কানে শুনে শিখুন'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Auto Voice Output Toggle */}
            <button
              onClick={() => {
                setAutoVoiceEnabled(!autoVoiceEnabled);
                if (autoVoiceEnabled) {
                  stopSpeaking();
                  setPlayingMessageId(null);
                  setIsSpeechPaused(false);
                }
              }}
              className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                autoVoiceEnabled
                  ? 'bg-amber-700 text-amber-100 hover:bg-amber-600'
                  : 'bg-amber-950/60 text-amber-400 hover:bg-amber-950'
              }`}
              title={autoVoiceEnabled ? 'স্বয়ংক্রিয় উত্তর মিউট করুন' : 'স্বয়ংক্রিয় উত্তর শোনান'}
            >
              {autoVoiceEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-amber-300" />
                  <span className="text-[10px] font-medium hidden sm:inline">মিউট</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-stone-400" />
                  <span className="text-[10px] font-medium hidden sm:inline">শব্দ চালু</span>
                </>
              )}
            </button>

            <button
              onClick={() => {
                stopSpeaking();
                setIsAiDrawerOpen(false);
              }}
              className="p-1.5 rounded-full hover:bg-amber-800 text-amber-200 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Lesson Context Ribbon if viewing a lesson */}
        {selectedLesson && (
          <div className="bg-amber-50 px-4 py-2 border-b border-amber-200 text-xs text-amber-950 flex items-center gap-1.5 font-medium">
            <Lightbulb className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span className="truncate">বর্তমান পাঠ: {selectedLesson.titleBn}</span>
          </div>
        )}

        {/* Live Voice Recording Status Banner */}
        {isRecording && (
          <div className="bg-red-500 text-white px-4 py-2.5 flex items-center justify-between animate-pulse">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Radio className="w-4 h-4 animate-spin" />
              <span>বাংলায় কথা বলুন... শুনছি</span>
            </div>
            <button
              onClick={stopRecording}
              className="bg-white text-red-600 font-bold text-xs px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-sm"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>বলা শেষ</span>
            </button>
          </div>
        )}

        {/* Chat Messages Body */}
        <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-stone-50/50">
          {messages.map((m) => {
            const isPlayingThis = playingMessageId === m.id;
            return (
              <div
                key={m.id}
                className={`flex items-start gap-2.5 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                    m.sender === 'user'
                      ? 'bg-amber-800 text-white'
                      : 'bg-amber-100 text-amber-950 border border-amber-200'
                  }`}
                >
                  {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4 text-amber-800" />}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed space-y-2 shadow-sm ${
                    m.sender === 'user'
                      ? 'bg-amber-800 text-white rounded-tr-none'
                      : 'bg-white text-stone-800 border border-stone-200 rounded-tl-none'
                  }`}
                >
                  {m.sender === 'ai' && m.source && (
                    <div className="text-[9px] font-semibold text-stone-500">
                      {m.source === 'gemini'
                        ? `Gemini${m.model ? ` · ${m.model}` : ''}`
                        : 'স্থানীয় fallback · Gemini উত্তর নয়'}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{m.text}</div>

                  {/* Audio Speaker Button for AI Message */}
                  {m.sender === 'ai' && (
                    <div className="flex items-center justify-between pt-1 border-t border-stone-100 text-[10px]">
                      <div className="flex items-center gap-1">
                        {isPlayingThis && (
                          <span role="status" className="mr-1 text-[9px] text-amber-800">
                            {isSpeechLoading ? 'কণ্ঠ তৈরি হচ্ছে' : isSpeechPaused ? 'থামানো আছে' : 'শোনানো হচ্ছে'}
                          </span>
                        )}
                        {!isPlayingThis ? (
                          <button
                            onClick={() => handlePlayVoice(m.id, m.text)}
                            aria-label="উত্তরটি আবার শুনুন"
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-amber-700" />
                            <span>শুনুন / আবার শুনুন</span>
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                if (isSpeechPaused) {
                                  resumeSpeaking();
                                  setIsSpeechPaused(false);
                                } else {
                                  pauseSpeaking();
                                  setIsSpeechPaused(true);
                                }
                              }}
                              aria-label={isSpeechPaused ? 'কথা চালিয়ে যান' : 'কথা থামিয়ে রাখুন'}
                              className="rounded-lg p-1.5 text-amber-900 hover:bg-amber-100"
                            >
                              {isSpeechPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => {
                                stopSpeaking();
                                setPlayingMessageId(null);
                                setIsSpeechLoading(false);
                                setIsSpeechPaused(false);
                              }}
                              aria-label="কথা বন্ধ করুন"
                              className="rounded-lg p-1.5 text-amber-900 hover:bg-amber-100"
                            >
                              <Square className="w-3.5 h-3.5 fill-current" />
                            </button>
                          </>
                        )}
                      </div>

                      <span className="text-[9px] text-stone-400 font-sans">{m.timestamp}</span>
                    </div>
                  )}

                  {m.sender === 'user' && (
                    <div className="text-[9px] text-right font-sans text-amber-200/80">
                      {m.timestamp}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-2 text-stone-500 text-xs bg-white p-3 rounded-2xl border border-stone-200 w-fit">
              <Loader2 className="w-4 h-4 animate-spin text-amber-700" />
              <span>{loadingLabel}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Question Chips */}
        <div className="p-2.5 bg-stone-100 border-t border-stone-200 space-y-1.5">
          <p className="text-[10px] text-stone-500 font-medium px-1 flex items-center gap-1">
            <HelpCircle className="w-3 h-3 text-amber-700" />
            দ্রুত জিজ্ঞাসা করুন:
          </p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                onClick={() => handleSend(qp)}
                className="px-2.5 py-1 bg-white hover:bg-amber-50 text-stone-700 hover:text-amber-900 border border-stone-200 rounded-lg text-[11px] whitespace-nowrap transition-colors shrink-0 shadow-2xs"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        {chatError && (
          <div role="alert" className="mx-3 mb-2 flex items-start justify-between gap-2 bg-red-50 border border-red-200 text-red-900 text-[11px] leading-relaxed rounded-xl p-2.5">
            <span>{chatError}</span>
            <button type="button" aria-label="বার্তা বন্ধ করুন" onClick={() => setChatError(null)} className="font-bold shrink-0">
              ✕
            </button>
          </div>
        )}

        {/* Voice problems (no Bangla voice, mic blocked, transcription unavailable) */}
        {voiceNotice && (
          <div role="alert" className="mx-3 mb-2 flex items-start justify-between gap-2 bg-amber-50 border border-amber-300 text-amber-950 text-[11px] leading-relaxed rounded-xl p-2.5">
            <span>{voiceNotice}</span>
            <button type="button" aria-label="বার্তা বন্ধ করুন" onClick={() => setVoiceNotice(null)} className="font-bold shrink-0">
              ✕
            </button>
          </div>
        )}

        {/* Switch modes without preventing transcription review before sending. */}
        <div className="border-t border-stone-200 bg-white p-3">
          <div className="mb-2 flex w-fit rounded-xl bg-stone-100 p-1" role="group" aria-label="কথোপকথনের ধরন">
            <button
              type="button"
              onClick={() => {
                if (isRecording) stopRecording();
                setInputMode('text');
              }}
              aria-pressed={inputMode === 'text'}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${inputMode === 'text' ? 'bg-white text-amber-900 shadow-sm' : 'text-stone-600'}`}
            >
              <MessageSquareText className="h-3.5 w-3.5" /> লিখে বলুন
            </button>
            <button
              type="button"
              onClick={() => setInputMode('voice')}
              aria-pressed={inputMode === 'voice'}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${inputMode === 'voice' ? 'bg-white text-amber-900 shadow-sm' : 'text-stone-600'}`}
            >
              <AudioLines className="h-3.5 w-3.5" /> মুখে বলুন
            </button>
          </div>
          {inputMode === 'voice' && (
            <p className="mb-2 text-[10px] leading-relaxed text-stone-500">
              {transcriptReady
                ? 'শোনা কথাটি নিচে দেখুন, প্রয়োজনে ঠিক করে তারপর পাঠান।'
                : speechRecognitionSupported
                  ? 'বাংলায় বলুন; লেখা তৈরি হলে যাচাই করে পাঠাতে পারবেন।'
                  : 'রেকর্ড করা কথা লেখা হবে; পাঠানোর আগে আপনি তা সংশোধন করতে পারবেন।'}
              {' '}অ্যাপ রেকর্ডিং সংরক্ষণ করে না।
            </p>
          )}
          <div className="flex items-center gap-2">
            {inputMode === 'voice' && (
              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isLoading}
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all shadow-sm ${
                  isRecording
                    ? 'bg-red-600 text-white animate-pulse ring-4 ring-red-200'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                }`}
                title={isRecording ? 'রেকর্ডিং বন্ধ করুন' : 'মুখে বাংলায় বলুন'}
                aria-label={isRecording ? 'রেকর্ডিং বন্ধ করুন' : 'মুখে বাংলায় বলুন'}
              >
                {isRecording ? <Square className="w-5 h-5 fill-current" /> : <Mic className="w-5 h-5" />}
              </button>
            )}
            <input
              type="text"
              aria-label={inputMode === 'voice' ? 'শোনা বাংলা কথা, সম্পাদনা করা যাবে' : 'বাংলায় প্রশ্ন লিখুন'}
              lang="bn"
              placeholder={isRecording ? 'শুনছি, বলুন...' : inputMode === 'voice' ? 'শোনা কথাটি এখানে দেখা যাবে...' : 'বাংলায় প্রশ্ন লিখুন...'}
              value={inputPrompt}
              onChange={(e) => {
                setInputPrompt(e.target.value);
                setTranscriptReady(false);
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs focus:border-transparent focus:outline-none focus:ring-2 focus:ring-amber-700 sm:text-sm"
            />
            <button
              disabled={!inputPrompt.trim() || isLoading || isRecording}
              onClick={() => handleSend()}
              className="w-11 h-11 rounded-2xl bg-amber-800 hover:bg-amber-900 text-white flex items-center justify-center shrink-0 disabled:opacity-40 transition-all shadow-sm active:scale-95"
              title="বার্তা পাঠান"
              aria-label="বার্তা পাঠান"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};