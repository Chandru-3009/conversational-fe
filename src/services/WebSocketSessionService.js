/**
 * WebSocketSessionService
 * Enhanced version with Safari support, interruption management, and improved audio handling
 * Maintains compatibility with existing React chat flow
 */

import GeminiAnalysisService from './GeminiAnalysisService';

class WebSocketSessionService {
  constructor(options = {}) {
    // Callbacks to integrate with React UI (unchanged)
    this.callbacks = {
      onUpdateConnectionStatus: options.onUpdateConnectionStatus || (() => {}),
      onAddMessage: options.onAddMessage || (() => {}),
      onRemoveStatusMessage: options.onRemoveStatusMessage || (() => {}),
      onShowError: options.onShowError || ((msg) => console.error(msg)),
      onShowSuccess: options.onShowSuccess || (() => {}),
      onAgentConfig: options.onAgentConfig || (() => {}),
      onCallStateChange: options.onCallStateChange || (() => {}),
      onSectionUpdate: options.onSectionUpdate || (() => {}),
      onIntentUpdate: options.onIntentUpdate || (() => {}),
      onConversationSummary: options.onConversationSummary || (() => {}),
      onImageRequired: options.onImageRequired || (() => {}),
      onImageUploadComplete: options.onImageUploadComplete || (() => {}),
      onAddCustomMessage: options.onAddCustomMessage || (() => {}),
    };

    // Optional WebRTC/data channel support (unchanged)
    this.enableWebRTC = !!options.enableWebRTC;
    this.createDataChannel = typeof options.createDataChannel === 'function' ? options.createDataChannel : null;

    // Session state (unchanged)
    this.sessionId = null;
    this.userId = null;
    this.userEmail = null;
    this.agentId = options.agentId || null;
    this.backendBaseUrl = options.backendBaseUrl || 'http://localhost:3030';

    // WebSocket (unchanged)
    this.websocket = null;
    this.isInCall = false;
    this.isConnected = false;

    // WebRTC/Data channel state (unchanged)
    this.peerConnection = null;
    this.dataChannel = null;
    this.ephemeralKey = null;

    // Audio playback queue (unchanged)
    this.audioQueue = [];
    this.isPlayingAudio = false;
    this.currentAudio = null;
    this.currentAudioUrl = null;
    this.addedAudioStatusMessage = false;

    // Ringtone (unchanged)
    this.audioContext = null;
    this.isPlayingRingtone = false;
    this.ringtoneInterval = null;

    // Intent-based conversation state (unchanged)
    this.agent = null;
    this.user = null;
    this.currentSection = null;
    this.currentIntent = null;
    this.currentIntentResponse = null;
    this.completedFields = {};
    this.conversationHistory = [];
    this.conversationSummary = [];
    this.userLatestResponse = null;
    this.intentRetryCount = 0;
    this.maxIntentRetries = 3;
    this.remainingSections = [];
    
    // Image upload state
    this.currentImageRequirement = null;
    this.pendingImages = [];
    this.imageRequirementTimeout = null;
    this.hasUploadedImages = false; // Track if images have been uploaded in current session
    
    // Car damage analysis state
    this.geminiService = new GeminiAnalysisService({
      apiKey: options.geminiApiKey || process.env.REACT_APP_GEMINI_API_KEY
    });
    this.pendingDamageAnalysis = null; // Stores images and description for analysis
    this.damageAnalysisResult = null; // Stores the analysis result
    this.damageAnalysisMessageSent = false; // Prevents duplicate analysis messages

    // Conversation summary management (unchanged)
    this.conversationSummaryThreshold = 5;
    this.lastSummaryLength = 0;

    // Speech Recognition (unchanged base)
    this.speechRecognition = null;
    this.isListening = false;

    // Track which intent a transcript belongs to (unchanged)
    this.lastTranscriptIntentId = null;

    // NEW: Safari detection and support
    this.isIOSSafari = this.detectIOSSafari();
    
    // NEW: Interruption management
    this.turnId = 0;
    this.currentTurnId = null;
    this.lastSessionInterruptTurnId = null;
    this.sessionStarted = false;
    
    // NEW: Speech accumulation system
    this.accumulatedSpeech = '';
    this.speechAccumulationTimeout = null;
    this.speechAccumulationDelay = 3000; // Wait 3 seconds after last speech
    this.lastSpeechTime = 0;
    
    // NEW: Enhanced error handling
    this.consecutiveAbortedErrors = 0;
    this.maxConsecutiveAbortedErrors = 3;
    this.restartAttempts = 0;
    this.maxRestartAttempts = 5;
    
    // NEW: Audio coordination
    this.audioPlaybackDelay = 500;
    this.lastAudioEndTime = 0;

    if (!this.agentId) {
      this.extractAgentIdFromURL();
    }
  }

  // NEW: Safari detection
  detectIOSSafari() {
    const userAgent = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(userAgent);
    const isSafari = /Safari/.test(userAgent) && !/Chrome/.test(userAgent);
    const isWebKit = /WebKit/.test(userAgent);
    const isIOSSafari = isIOS && isSafari && isWebKit;
    
    if (isIOSSafari) {
      console.log('🍎 iOS Safari detected - applying specific handling');
    }
    
    return isIOSSafari;
  }

  // NEW: Get turn ID for interruption management
  getTurnId() {
    this.turnId++;
    return this.turnId;
  }

  async fetchCompiledAgent() {
    if (!this.agentId) return;
    try {
      const res = await fetch(`${this.backendBaseUrl}/api/agents/${this.agentId}/compiled`, {
        method: 'GET'
      });
      const json = await res.json();
      if (json?.success && json?.data) {
        this.agent = json.data;
        try {
          console.log('Compiled agent (old format) loaded from API:', this.agent);
        } catch {}
        this.callbacks.onAgentConfig(this.agent);
      }
    } catch (e) {
      this.callbacks.onShowError('Failed to load agent config');
    }
  }

  // Utilities (unchanged)
  generateSessionId() {
    return 'ameya_session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  generateUserId() {
    return 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  extractAgentIdFromURL() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      this.agentId = urlParams.get('agentId');
    } catch {}
  }

  getWebSocketUrl() {
    const currentHost = window.location.hostname;
    const currentPort = window.location.port || (window.location.protocol === 'https:' ? '443' : '80');

    if (!currentHost || currentHost === 'localhost' || currentHost === '127.0.0.1') {
      return 'ws://localhost:3031';
    } else {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${protocol}//${currentHost}:${currentPort === '80' ? '3031' : currentPort}/ws`;
    }
  }

  // Public API
  async initializeSession(userEmail) {
    this.userEmail = userEmail || null;
    this.sessionId = this.generateSessionId();
    this.userId = this.generateUserId();

    // Fetch compiled agent before connecting
    await this.fetchCompiledAgent();

    // NEW: Request microphone permission for Safari
    if (this.isIOSSafari) {
      await this.requestMicrophonePermissionForSafari();
    }

    if (this.enableWebRTC) {
      this.initializeWebRTC();
    }

    this.startRingtone();
    await this.connectWebSocket();
  }

  // NEW: Request microphone permission for Safari
  async requestMicrophonePermissionForSafari() {
    if (!window.isSecureContext) {
      console.error('❌ iOS Safari requires HTTPS for speech recognition');
      this.callbacks.onShowError('Speech recognition requires HTTPS on iOS Safari.');
      return;
    }

    try {
      console.log('🎤 Requesting microphone permission for iOS Safari...');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
          sampleRate: 48000,
          channelCount: 1
        }
      });
      
      // Stop the stream immediately - we just needed permission
      stream.getTracks().forEach(track => track.stop());
      console.log('✅ Microphone permission granted for iOS Safari');
    } catch (error) {
      console.error('❌ iOS Safari microphone permission denied:', error);
      this.callbacks.onShowError('Microphone access is required. Please allow microphone access and refresh.');
    }
  }

  async connectWebSocket() {
    return new Promise((resolve, reject) => {
      try {
        const wsUrl = this.getWebSocketUrl();
        try { console.log('🔗 Connecting WebSocket:', wsUrl); } catch {}
        this.websocket = new WebSocket(`${wsUrl}?sessionId=${this.sessionId}${this.userEmail ? `&userEmail=${encodeURIComponent(this.userEmail)}` : ''}`);

        this.websocket.onopen = () => {
          this.isConnected = true;
          try { console.log('🔗 WebSocket connected'); } catch {}
          this.callbacks.onUpdateConnectionStatus('connecting', 'Connecting...');
          setTimeout(() => this.sendClientReady(), 1000);
          resolve();
        };

        this.websocket.onmessage = (event) => {
          try {
            this.callbacks.onUpdateConnectionStatus('connected', 'Connected');
            const message = JSON.parse(event.data);
            this.sessionStarted = false; // NEW: Track session state
            try { console.log('📡 Received WS message:', message.type); } catch {}
            this.handleWebSocketMessage(message);
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        };

        this.websocket.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.callbacks.onShowError('Connection error. Please try again.');
          this.callbacks.onUpdateConnectionStatus('disconnected', 'Connection failed');
        };

        this.websocket.onclose = () => {
          this.isConnected = false;
          this.callbacks.onUpdateConnectionStatus('disconnected', 'Disconnected');
          this.stopRingtone();
          this.stopAllAudio();
          // NEW: Clean up on close
          this.cleanupOnDisconnect();
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  // NEW: Cleanup on disconnect
  cleanupOnDisconnect() {
    this.sessionStarted = false;
    this.currentTurnId = null;
    this.lastSessionInterruptTurnId = null;
    this.accumulatedSpeech = '';
    if (this.speechAccumulationTimeout) {
      clearTimeout(this.speechAccumulationTimeout);
      this.speechAccumulationTimeout = null;
    }
  }

  endSession() {
    if (this.isInCall) {
      this.endCall();
    }

    this.stopRingtone();
    this.stopAllAudio();

    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }

    // Reset state
    this.sessionId = null;
    this.userId = null;
    this.ephemeralKey = null;
    this.isConnected = false;
    
    // NEW: Reset additional state
    this.sessionStarted = false;
    this.currentTurnId = null;
    this.lastSessionInterruptTurnId = null;
    this.accumulatedSpeech = '';
    
    this.callbacks.onUpdateConnectionStatus('disconnected', 'Disconnected');
    this.callbacks.onAddMessage('Session ended', 'ai');
  }

  // WebSocket Messaging
  sendClientReady() {
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      const request = {
        type: 'client_ready_request',
        sessionId: this.sessionId,
        data: {
          agentId: this.agentId,
          userEmail: this.userEmail,
        },
        timestamp: Date.now(),
      };

      try { console.log('✅ Sending client ready request:', { sessionId: this.sessionId }); } catch {}
      this.websocket.send(JSON.stringify(request));
      this.isInCall = true;
      this.callbacks.onCallStateChange(true);
    }
  }

  handleWebSocketMessage(message) {
    switch (message.type) {
      case 'realtime_session_response':
        break;

      case 'client_ready_response':
        this.handleClientReadyResponse(message);
        this.isInCall = true;
        this.callbacks.onCallStateChange(true);
        break;

      case 'ai_response': {
        this.stopRingtone();
        const data = message.data || {};
        
        // NEW: Check turn ID for interruption handling
        if (data.turnId && data.turnId !== this.currentTurnId) {
          console.log('🛑 AI response for old turn, skipping');
          return;
        }
        
        try { console.log('🤖 AI response', { hasIntent: !!data.intentResponse, audioLen: data.audio ? data.audio.length : 0 }); } catch {}
        if (data.intentResponse) {
          this.processIntentResponse(data.intentResponse);
        }
        if (data.audio) {
          this.playAudio(data.audio);
        }
        break;
      }

      case 'conversation_summary_response':
        this.handleConversationSummaryResponse(message);
        break;

      case 'audio':
        try { console.log('🔊 Audio message length:', message?.data?.audio?.length || 0); } catch {}
        this.handleAudioMessage(message);
        break;

      case 'tts_response':
        try { console.log('🔊 TTS response length:', message?.data?.audio?.length || 0); } catch {}
        this.handleTTSResponse(message);
        break;

      case 'error':
        this.callbacks.onShowError(message.data?.message || 'An error occurred');
        break;

      case 'status':
        break;

      default:
        break;
    }
  }

  handleClientReadyResponse(message) {
    try {
      if (message.data && message.data.agent) {
        this.agent = this.agent || message.data.agent;
        this.user = message.data.userInfo;
        try { console.log('🤖 Agent configuration received'); } catch {}
      }

      if (!this.agent) {
        this.callbacks.onShowError('Agent config unavailable');
        return;
      }

      this.callbacks.onAgentConfig(this.agent);
      this.startConversation();
    } catch (error) {
      this.callbacks.onShowError('Error processing client ready response: ' + error.message);
    }
  }

  handleAudioMessage(message) {
    if (message.data && message.data.audio) {
      this.playAudio(message.data.audio);
    }
  }

  handleTTSResponse(message) {
    if (message.data && message.data.audio) {
      this.playAudio(message.data.audio);
    }
  }

  handleConversationSummaryResponse(message) {
    try {
      if (message.data && message.data.summary) {
        const summary = message.data.summary;
        this.conversationSummary.push(summary);

        const conversationsToRemove = this.lastSummaryLength;
        if (conversationsToRemove > 0 && this.conversationHistory.length >= conversationsToRemove) {
          this.conversationHistory = this.conversationHistory.slice(conversationsToRemove);
        }

        this.callbacks.onConversationSummary(summary);
      }
    } catch (error) {
      console.error('Error processing conversation summary response:', error);
    }
  }

  // Conversation Flow (unchanged core logic)
  startConversation() {
    if (this.agent && this.agent.about) {
      this.setSystemPrompt(this.agent.about);
    }
    
    // Send welcome greeting
    const welcomeMessage = "Welcome to SAC Motors! I'm your AI automotive service assistant, here to help you with car repairs, damage assessments, and service bookings. How can I assist you with your vehicle today?";
    this.callbacks.onAddMessage(welcomeMessage, 'ai');
    this.conversationHistory.push({ speaker: 'agent', text: welcomeMessage });
    this.convertTextToSpeech(welcomeMessage);
    
    let sections = (this.agent && Array.isArray(this.agent.sections)) ? this.agent.sections : [];
    this.remainingSections = sections.filter(section => section.intents && section.intents.length > 0);
    try { console.log(`🎯 Starting conversation with ${this.remainingSections.length} sections`); } catch {}
    if (this.remainingSections.length > 0) {
      this.processSection();
    }
  }

  processSection() {
    if (!this.remainingSections || this.remainingSections.length === 0) {
      this.completeConversation();
      return;
    }
    const section = this.remainingSections.shift();
    try { console.log('🎯 Processing section:', section?.name); } catch {}
    this.callbacks.onSectionUpdate(section);
    this.startSectionIntents(section);
  }

  startSectionIntents(section) {
    if (!section.intents || section.intents.length === 0) {
      this.processSection();
      return;
    }
    this.currentSection = section;
    this.currentIntent = section.intents[0];
    this.intentRetryCount = 0;
    try { console.log('🎯 Starting first intent:', this.currentIntent?.intent); } catch {}
    this.callbacks.onIntentUpdate(this.currentIntent);
    this.processCurrentIntent();
  }

  getNextIntent() {
    if (!this.currentSection || !this.currentSection.intents) return null;
    const currentIndex = this.currentSection.intents.findIndex(intent => intent.id === this.currentIntent.id);
    if (currentIndex === -1 || currentIndex >= this.currentSection.intents.length - 1) return null;
    return this.currentSection.intents[currentIndex + 1];
  }

  formatConversationHistory() {
    let formatted = [];
    if (this.conversationSummary.length > 0) {
      formatted.push('=== CONVERSATION SUMMARIES ===');
      formatted.push(this.conversationSummary[0]);
      formatted.push('=== RECENT CONVERSATION ===');
    }
    if (this.conversationHistory.length === 0) {
      return formatted.length === 0 ? 'None' : formatted.join('\n');
    }
    const recent = this.conversationHistory.map(entry => `${entry.speaker}: ${entry.text}`);
    formatted = formatted.concat(recent);
    return formatted.join('\n');
  }

  formatIntentPrompt(currentIntent, nextIntent, guidelines) {
    let prompt = `Intent ID:\n${currentIntent.id}\n\n`;
    prompt += `Current Intent:\n${currentIntent.intent}\n\n`;
    if (currentIntent.fieldsToExtract && currentIntent.fieldsToExtract.length > 0) {
      prompt += 'Fields to Extract:\n';
      currentIntent.fieldsToExtract.forEach(field => {
        prompt += `- ${field.name}: ${field.description}${field.example ? ` (e.g., ${field.example})` : ''}\n`;
      });
    } else {
      prompt += 'No fields to extract\n';
    }
    if (currentIntent?.context) {
      prompt += `\nContext:\n${currentIntent.context}\n`;
    }
    if (nextIntent) {
      prompt += `\nNext Intent:\n${nextIntent.intent}\n`;
    } else {
      prompt += `\nNext Intent:\nNone\n`;
    }
    prompt += `\nConversation so far:\n${this.formatConversationHistory()}\n`;
    if (this.userLatestResponse) {
      prompt += `\nUser's latest response:\n${this.userLatestResponse}\n`;
    }
    if (guidelines) {
      prompt += `\n${guidelines}`;
    }
    return prompt;
  }

  processCurrentIntent() {
    if (!this.currentIntent) return;
    const nextIntent = this.getNextIntent();
    const prompt = this.formatIntentPrompt(this.currentIntent, nextIntent, this.currentSection?.guidelines);
    try { console.log('🎯 Processing intent:', this.currentIntent?.intent); } catch {}
    this.sendIntentToLLM(prompt);
  }

  // ENHANCED: Send intent with turn ID
  sendIntentToLLM(text) {
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      this.currentTurnId = this.getTurnId(); // NEW: Generate turn ID
      const message = {
        type: 'user_message',
        sessionId: this.sessionId,
        turnId: this.currentTurnId, // NEW: Include turn ID
        data: text,
        timestamp: Date.now(),
      };
      try { console.log('📤 Sending prompt with turnId:', this.currentTurnId); } catch {}
      this.sessionStarted = true; // NEW: Mark session as started
      this.websocket.send(JSON.stringify(message));
    } else {
      this.callbacks.onShowError('Connection not ready. Please try again.');
    }
  }

  processIntentResponse(intentResponse) {
    try {
      this.currentIntentResponse = intentResponse;
      const { isCompleted, fields, nextPrompt, requiresImage, imageFieldName } = this.currentIntentResponse;
      try { console.log('🎯 Intent response', { isCompleted, hasNextPrompt: !!nextPrompt, requiresImage }); } catch {}

      if (isCompleted && fields) {
        this.completedFields = { ...this.completedFields, ...fields };
      }

      if (nextPrompt) {
        // Skip adding nextPrompt if we're about to show damage analysis
        // This prevents duplicate messages
        const isDamageAnalysisPrompt = nextPrompt.includes('{estimated_cost}') || nextPrompt.includes('crunch some numbers');
        
        if (!isDamageAnalysisPrompt) {
          this.conversationHistory.push({ speaker: 'agent', text: nextPrompt });
          this.callbacks.onAddMessage(nextPrompt, 'ai');
          this.checkAndTriggerConversationSummary();
          
          // Check if the AI message contains image request keywords
          this.checkMessageForImageRequest(nextPrompt);
        }
        
      }
      
      // Check if current intent requires image upload
      this.checkImageRequirement(requiresImage, imageFieldName);
    } catch (error) {
      this.callbacks.onShowError('Error processing intent response: ' + error.message);
    }
  }
  
  // Check if AI message contains image request keywords
  checkMessageForImageRequest(message) {
    if (!message || typeof message !== 'string') return;
    
    console.log('🔍 Checking message for image request:', message);
    
    // Clear and simple detection for AI image requests
    const lowerMessage = message.toLowerCase();
    
    // Check for explicit image upload requests - more flexible detection
    const hasImageRequest = (
      // Direct upload requests with action verbs
      (lowerMessage.includes('upload') && (lowerMessage.includes('photo') || lowerMessage.includes('image') || lowerMessage.includes('picture'))) ||
      (lowerMessage.includes('send') && (lowerMessage.includes('photo') || lowerMessage.includes('image') || lowerMessage.includes('picture'))) ||
      (lowerMessage.includes('share') && (lowerMessage.includes('photo') || lowerMessage.includes('image') || lowerMessage.includes('picture'))) ||
      
      // Specific request patterns - more flexible
      lowerMessage.includes('please upload') ||
      lowerMessage.includes('could you upload') ||
      lowerMessage.includes('can you upload') ||
      lowerMessage.includes('would you upload') ||
      lowerMessage.includes('upload photos') ||
      lowerMessage.includes('upload images') ||
      lowerMessage.includes('upload pictures') ||
      
      // Intent-based triggers
      lowerMessage.includes('requestimage') ||
      lowerMessage.includes('request image') ||
      
      // Additional patterns for automotive context
      lowerMessage.includes('photos of the') ||
      lowerMessage.includes('images of the') ||
      lowerMessage.includes('pictures of the') ||
      lowerMessage.includes('damaged area') ||
      lowerMessage.includes('problematic area')
    );
    
    // Don't trigger on analysis or description messages - more specific
    const isAnalysisMessage = (
      lowerMessage.includes('based on my analysis') ||
      lowerMessage.includes('analysis of') ||
      lowerMessage.includes('i recommend') ||
      lowerMessage.includes('estimated cost') ||
      lowerMessage.includes('would you like me to proceed') ||
      lowerMessage.includes('scheduling an appointment') ||
      (lowerMessage.includes('recommend') && !lowerMessage.includes('upload'))
    );
    
    console.log('🔍 hasImageRequest:', hasImageRequest);
    console.log('🔍 isAnalysisMessage:', isAnalysisMessage);
    console.log('🔍 hasUploadedImages:', this.hasUploadedImages);
    console.log('🔍 Message analysis:', {
      message: message,
      lowerMessage: lowerMessage,
      hasUpload: lowerMessage.includes('upload'),
      hasPhoto: lowerMessage.includes('photo'),
      hasImage: lowerMessage.includes('image'),
      hasPicture: lowerMessage.includes('picture'),
      hasPleaseUpload: lowerMessage.includes('please upload'),
      hasUploadPhotos: lowerMessage.includes('upload photos')
    });
    
    if (hasImageRequest && !isAnalysisMessage && !this.hasUploadedImages) {
      console.log('📷 Triggering image uploader');
      // Set image requirement to trigger uploader
      this.currentImageRequirement = {
        fieldName: 'images',
        intentId: this.currentIntent?.id || 'generic',
        triggeredByMessage: true
      };
      
      // Trigger the uploader visibility
      this.callbacks.onImageRequired(this.currentImageRequirement);
      
      // Auto-hide after 60 seconds if no upload
      this.imageRequirementTimeout = setTimeout(() => {
        if (this.currentImageRequirement && this.currentImageRequirement.triggeredByMessage) {
          this.currentImageRequirement = null;
          this.callbacks.onImageRequired(null);
        }
      }, 60000); // 60 seconds
    } else {
      console.log('📷 NOT triggering image uploader - conditions not met');
    }
  }
  
  checkImageRequirement(requiresImage, imageFieldName) {
    console.log('🔍 checkImageRequirement called with:', { requiresImage, imageFieldName, hasUploadedImages: this.hasUploadedImages });
    
    // Check if intent response explicitly requires image
    if (requiresImage) {
      console.log('📷 Intent explicitly requires image');
      this.currentImageRequirement = {
        fieldName: imageFieldName || 'images',
        intentId: this.currentIntent?.id
      };
      this.callbacks.onImageRequired(this.currentImageRequirement);
      return;
    }
    
    // Also check if current intent has image fields to extract
    if (this.currentIntent && this.currentIntent.fieldsToExtract) {
      console.log('🔍 Checking current intent fields:', this.currentIntent.fieldsToExtract);
      const imageField = this.currentIntent.fieldsToExtract.find(field => 
        field.type === 'image' || 
        field.type === 'images' || 
        field.name.toLowerCase().includes('image') ||
        field.name.toLowerCase().includes('photo') ||
        field.name.toLowerCase().includes('picture')
      );
      
      if (imageField && !this.hasUploadedImages) {
        console.log('📷 Found image field in intent:', imageField);
        this.currentImageRequirement = {
          fieldName: imageField.name,
          intentId: this.currentIntent.id
        };
        this.callbacks.onImageRequired(this.currentImageRequirement);
      } else if (imageField && this.hasUploadedImages) {
        console.log('📷 Image field found but images already uploaded, skipping');
      } else {
        console.log('📷 No image field found in intent');
        this.currentImageRequirement = null;
        this.callbacks.onImageRequired(null);
      }
    }
  }
  
  // Handle image upload from user
  handleImageUpload(images) {
    if (!this.currentImageRequirement) {
      console.warn('No image requirement active');
      return;
    }
    
    try {
      console.log('📷 Processing', images.length, 'image(s)');
      
      // Store images temporarily
      this.pendingImages = images;
      
      // Add images to completed fields
      const fieldName = this.currentImageRequirement.fieldName;
      this.completedFields = {
        ...this.completedFields,
        [fieldName]: images
      };
      
      // Remove any loading messages
      this.callbacks.onRemoveStatusMessage?.();
      
      // Show images in chat - we need to add the message manually since addMessage doesn't support custom message types
      const userMessage = {
        id: `user-images-${Date.now()}`,
        type: 'user-images',
        content: `Uploaded ${images.length} image${images.length > 1 ? 's' : ''}`,
        images: images,
        timestamp: new Date()
      };
      
      // We need to call a different callback that can handle custom message objects
      if (this.callbacks.onAddCustomMessage) {
        this.callbacks.onAddCustomMessage(userMessage);
      } else {
        // Fallback: just add a text message
        this.callbacks.onAddMessage(`Uploaded ${images.length} image${images.length > 1 ? 's' : ''}`, 'user');
      }
      
      // Add to conversation history
      this.conversationHistory.push({ 
        speaker: 'user', 
        text: `[Uploaded ${images.length} image(s)]` 
      });
      
      // Notify upload complete
      this.callbacks.onImageUploadComplete(images);
      
      // Mark as user response
      this.userLatestResponse = `I've uploaded ${images.length} image(s)`;
      
      // Move to next intent if current is complete
      if (this.currentIntentResponse && this.currentIntentResponse.isCompleted) {
        this.moveToNextIntent();
      } else {
        // Process current intent with image confirmation
        this.processCurrentIntent();
      }
      
      // Clear image requirement
      this.currentImageRequirement = null;
      this.callbacks.onImageRequired(null);
      
      // Clear timeout if exists
      if (this.imageRequirementTimeout) {
        clearTimeout(this.imageRequirementTimeout);
        this.imageRequirementTimeout = null;
      }
      
      // Mark that images have been uploaded
      this.hasUploadedImages = true;
      
      // Check if we should trigger damage analysis
      this.checkForDamageAnalysis(images);
      
    } catch (error) {
      this.callbacks.onShowError('Error processing images: ' + error.message);
    }
  }

  // Check if we should trigger damage analysis
  checkForDamageAnalysis(images) {
    console.log('🔍 Checking for damage analysis trigger...');
    
    // Store images for potential analysis
    this.pendingDamageAnalysis = {
      images: images,
      description: null,
      timestamp: Date.now()
    };
    
    // Check if we have a description from the user's latest response
    if (this.userLatestResponse && this.userLatestResponse.trim()) {
      this.pendingDamageAnalysis.description = this.userLatestResponse.trim();
      this.triggerDamageAnalysis();
    } else {
      // Ask for description if not provided
      this.requestDamageDescription();
    }
  }
  
  // Request damage description from user
  requestDamageDescription() {
    const message = "I can see the damage images you've uploaded. Could you please describe what happened and what specific damage you can see? This will help me provide a more accurate repair estimate.";
    
    this.conversationHistory.push({ speaker: 'agent', text: message });
    this.callbacks.onAddMessage(message, 'ai');
  }
  
  // Trigger damage analysis when both images and description are available
  async triggerDamageAnalysis() {
    if (!this.pendingDamageAnalysis || !this.pendingDamageAnalysis.images || !this.pendingDamageAnalysis.description) {
      console.log('⚠️ Cannot trigger analysis: missing images or description');
      return;
    }
    
    try {
      console.log('🔍 Starting damage analysis with Gemini...');
      
      // Add analysis status message
      this.callbacks.onAddMessage('Analyzing damage images and description...', 'status');
      
      // Perform analysis
      const analysisResult = await this.geminiService.analyzeCarDamage(
        this.pendingDamageAnalysis.images,
        this.pendingDamageAnalysis.description
      );
      
      // Store the result
      this.damageAnalysisResult = analysisResult;
      
      // Add analysis result to completed fields
      this.completedFields = {
        ...this.completedFields,
        damageAnalysis: analysisResult
      };
      
      // Remove status message
      this.callbacks.onRemoveStatusMessage?.();
      
      // Format and display the analysis result
      this.displayDamageAnalysisResult(analysisResult);
      
      // Clear pending analysis
      this.pendingDamageAnalysis = null;
      
    } catch (error) {
      console.error('❌ Damage analysis failed:', error);
      
      // Remove status message
      this.callbacks.onRemoveStatusMessage?.();
      
      // Show error message
      const errorMessage = `Sorry, I encountered an issue analyzing the damage images. ${error.message}. Please try again or contact support for manual assessment.`;
      this.callbacks.onAddMessage(errorMessage, 'ai');
      
      // Clear pending analysis
      this.pendingDamageAnalysis = null;
    }
  }
  
  // Display damage analysis result in chat
  displayDamageAnalysisResult(analysisResult) {
    try {
      // Prevent duplicate messages
      if (this.damageAnalysisMessageSent) {
        console.log('Damage analysis message already sent, skipping duplicate');
        return;
      }
      
      // Extract service type from analysis
      const serviceType = this.extractServiceType(analysisResult);
      
      // Create simple message with placeholders filled
      const simpleMessage = `Based on my analysis, the estimated cost for your service is ${analysisResult.total_estimated_cost}. The recommended service type is ${serviceType}. Would you like to proceed with scheduling an appointment?`;
      
      // Add to conversation
      this.conversationHistory.push({ speaker: 'agent', text: simpleMessage });
      this.callbacks.onAddMessage(simpleMessage, 'ai');
      this.convertTextToSpeech(simpleMessage);
      
      // Mark as sent to prevent duplicates
      this.damageAnalysisMessageSent = true;
      
      // Store the analysis result for potential further processing
      this.completedFields = {
        ...this.completedFields,
        damageAnalysis: analysisResult,
        estimated_cost: analysisResult.total_estimated_cost,
        service_type: serviceType
      };
      
    } catch (error) {
      console.error('Error displaying analysis result:', error);
      this.callbacks.onAddMessage('Analysis completed but there was an issue displaying the results.', 'ai');
    }
  }
  
  // Extract service type from analysis result
  extractServiceType(analysisResult) {
    if (!analysisResult.car_part_analysis || analysisResult.car_part_analysis.length === 0) {
      return 'General Repair Service';
    }
    
    // Get all damaged parts
    const damagedParts = analysisResult.car_part_analysis.map(part => part.part_name);
    
    // Create service type description
    if (damagedParts.length === 1) {
      return `${damagedParts[0]} Repair/Replacement`;
    } else if (damagedParts.length === 2) {
      return `${damagedParts[0]} and ${damagedParts[1]} Repair/Replacement`;
    } else {
      return `${damagedParts.slice(0, -1).join(', ')} and ${damagedParts[damagedParts.length - 1]} Repair/Replacement`;
    }
  }
  
  // Process user description for damage analysis
  processDamageDescription(description) {
    if (this.pendingDamageAnalysis && !this.pendingDamageAnalysis.description) {
      this.pendingDamageAnalysis.description = description.trim();
      this.triggerDamageAnalysis();
    }
  }

  moveToNextIntent() {
    // Clear any image requirement when moving to next intent
    if (this.currentImageRequirement) {
      this.currentImageRequirement = null;
      this.callbacks.onImageRequired(null);
    }
    
    // Clear timeout if exists
    if (this.imageRequirementTimeout) {
      clearTimeout(this.imageRequirementTimeout);
      this.imageRequirementTimeout = null;
    }
    
    // Reset uploaded images flag for new intent
    this.hasUploadedImages = false;
    
    // Reset damage analysis message flag for new intent
    this.damageAnalysisMessageSent = false;
    
    if (!this.currentSection || !this.currentSection.intents) {
      this.moveToNextSection();
      return;
    }
    const currentIndex = this.currentSection.intents.findIndex(intent => intent.id === this.currentIntent.id);
    if (currentIndex === -1) {
      this.moveToNextSection();
      return;
    }
    if (currentIndex >= this.currentSection.intents.length - 1) {
      this.moveToNextSection();
      return;
    }
    this.currentIntent = this.currentSection.intents[currentIndex + 1];
    this.intentRetryCount = 0;
    this.callbacks.onIntentUpdate(this.currentIntent);
    this.processCurrentIntent();
  }

  moveToNextSection() {
    this.currentSection = null;
    this.currentIntent = null;
    this.intentRetryCount = 0;
    this.processSection();
  }

  completeConversation() {
    const completionMessage = "Great! I've collected all the information I need. Thank you for sharing that with me!";
    this.callbacks.onAddMessage(completionMessage, 'ai');
    this.sendCompletedDataToServer();
    this.convertTextToSpeech(completionMessage);
  }

  checkAndTriggerConversationSummary() {
    const currentLength = this.conversationHistory.length;
    if (currentLength >= this.conversationSummaryThreshold && currentLength > this.lastSummaryLength) {
      this.sendConversationSummaryRequest();
      this.lastSummaryLength = currentLength;
    }
  }

  sendConversationSummaryRequest() {
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      const summaryRequest = {
        type: 'conversation_summary_request',
        sessionId: this.sessionId,
        data: {
          conversationHistory: this.conversationHistory,
          agentId: this.agent?.id,
        },
        timestamp: Date.now(),
      };
      this.websocket.send(JSON.stringify(summaryRequest));
    }
  }

  convertTextToSpeech(text) {
    try {
      if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
        this.websocket.send(JSON.stringify({
          type: 'tts_request',
          data: text,
          sessionId: this.sessionId,
        }));
      } else {
        throw new Error('WebSocket connection not available');
      }
    } catch (error) {
      this.callbacks.onShowError('Failed to convert text to speech: ' + error.message);
    }
  }

  // Audio playback queue
  playAudio(base64Audio) {
    this.addedAudioStatusMessage = false;
    this.audioQueue.push(base64Audio);
    this.processAudioQueue();
  }

  async processAudioQueue() {
    if (this.isPlayingAudio || this.audioQueue.length === 0) return;
    this.isPlayingAudio = true;
    const audioData = this.audioQueue.shift();

    try {
      if (!audioData || audioData.length < 100) {
        this.isPlayingAudio = false;
        if (this.addedAudioStatusMessage) {
          this.callbacks.onRemoveStatusMessage();
          this.addedAudioStatusMessage = false;
        }
        setTimeout(() => this.processAudioQueue(), 100);
        return;
      }

      try { console.log('🔊 Processing audio data, length:', audioData.length); } catch {}

      if (this.isListening) {
        try {
          console.log('🔇 Pausing speech recognition for TTS');
          this.stopListening();
        } catch {}
      }

      const audioBuffer = Uint8Array.from(atob(audioData), c => c.charCodeAt(0));
      let mimeType = 'audio/wav';
      if (audioBuffer.length > 4) {
        const header = new Uint8Array(audioBuffer.slice(0, 4));
        if (header[0] === 0xFF && header[1] === 0xFB) {
          mimeType = 'audio/mpeg';
        } else if (header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33) {
          mimeType = 'audio/mp3';
        } else if (header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46) {
          mimeType = 'audio/wav';
        }
      }

      const blob = new Blob([audioBuffer], { type: mimeType });
      const audioUrl = URL.createObjectURL(blob);
      const audio = new Audio(audioUrl);
      this.currentAudio = audio;
      this.currentAudioUrl = audioUrl;

      audio.onended = () => {
        try { console.log('🔊 Audio finished'); } catch {}
        URL.revokeObjectURL(audioUrl);
        this.isPlayingAudio = false;
        this.currentAudio = null;
        this.currentAudioUrl = null;
        this.lastAudioEndTime = Date.now(); // NEW: Track when audio ended
        if (this.addedAudioStatusMessage) {
          this.callbacks.onRemoveStatusMessage();
          this.addedAudioStatusMessage = false;
        }
        setTimeout(() => this.processAudioQueue(), 100);
        setTimeout(() => {
          if (!this.isPlayingAudio && this.isInCall && !this.isListening) {
            this.safeStartListening(); // NEW: Use safe start
          }
        }, 100);
      };
      
      audio.onerror = () => {
        try { console.log('❌ Audio playback error'); } catch {}
        URL.revokeObjectURL(audioUrl);
        this.isPlayingAudio = false;
        this.currentAudio = null;
        this.currentAudioUrl = null;
        if (this.addedAudioStatusMessage) {
          this.callbacks.onRemoveStatusMessage();
          this.addedAudioStatusMessage = false;
        }
        setTimeout(() => this.processAudioQueue(), 100);
      };

      try { console.log('🔊 Audio starting'); } catch {}
      await audio.play();
    } catch (error) {
      this.isPlayingAudio = false;
      if (this.addedAudioStatusMessage) {
        this.callbacks.onRemoveStatusMessage();
        this.addedAudioStatusMessage = false;
      }
      setTimeout(() => this.processAudioQueue(), 100);
    }
  }

  // Ringtone (unchanged)
  startRingtone() {
    if (this.isPlayingRingtone) return;
    try {
      this.isPlayingRingtone = true;
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const playTone = () => {
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.1, this.audioContext.currentTime + 0.1);
        gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.3);
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.3);
      };
      playTone();
      this.ringtoneInterval = setInterval(() => {
        if (!this.isPlayingRingtone) return;
        playTone();
      }, 1000);
    } catch (error) {
      this.isPlayingRingtone = false;
    }
  }

  stopRingtone() {
    if (!this.isPlayingRingtone) return;
    this.isPlayingRingtone = false;
    if (this.ringtoneInterval) {
      clearInterval(this.ringtoneInterval);
      this.ringtoneInterval = null;
    }
    if (this.audioContext) {
      try { this.audioContext.close(); } catch {}
      this.audioContext = null;
    }
  }

  stopAllAudio() {
    try {
      this.audioQueue = [];
      if (this.currentAudio) {
        try { this.currentAudio.onended = null; } catch {}
        try { this.currentAudio.onerror = null; } catch {}
        try { this.currentAudio.pause(); } catch {}
        try { this.currentAudio.src = ''; } catch {}
      }
      if (this.currentAudioUrl) {
        try { URL.revokeObjectURL(this.currentAudioUrl); } catch {}
      }
      this.currentAudio = null;
      this.currentAudioUrl = null;
      this.isPlayingAudio = false;
      if (this.addedAudioStatusMessage) {
        this.callbacks.onRemoveStatusMessage();
        this.addedAudioStatusMessage = false;
      }
    } catch {}
  }

  // ENHANCED: Web Speech API with Safari support
  initializeSpeechRecognition() {
    if (this.speechRecognition) return;
    
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.callbacks.onShowError('Speech recognition is not supported in this browser.');
      return;
    }
    
    this.speechRecognition = new SpeechRecognition();
    
    // Apply Safari-specific settings
    if (this.isIOSSafari) {
      console.log('🍎 Applying iOS Safari specific settings...');
      this.speechRecognition.continuous = false; // iOS Safari works better with non-continuous
      this.speechRecognition.interimResults = false; // Disable interim for better performance
    } else {
      this.speechRecognition.continuous = true;
      this.speechRecognition.interimResults = true;
    }
    
    this.speechRecognition.lang = 'en-US';
    this.speechRecognition.maxAlternatives = 1;

    this.speechRecognition.onstart = () => {
      this.isListening = true;
      this.consecutiveAbortedErrors = 0; // Reset on successful start
      try { console.log('🎤 Speech recognition started'); } catch {}
    };

    this.speechRecognition.onend = () => {
      this.isListening = false;
      try { console.log('🔇 Speech recognition ended'); } catch {}
      
      // Auto-restart if needed
      const timeSinceLastAudio = Date.now() - this.lastAudioEndTime;
      const shouldRestart = this.isInCall && 
                          !this.isPlayingAudio && 
                          timeSinceLastAudio > this.audioPlaybackDelay;
      
      if (shouldRestart) {
        setTimeout(() => {
          if (this.isInCall && !this.isPlayingAudio) {
            this.safeStartListening();
          }
        }, 200);
      }
    };

    this.speechRecognition.onresult = (event) => {
      // NEW: Detect interrupt
      if (this.sessionStarted && this.isPlayingAudio) {
        this.sendInterruptRequest();
      }
      
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        }
      }
      
      const userResponse = finalTranscript.trim();
      if (userResponse) {
        try { console.log('🎤 Final transcript:', userResponse); } catch {}
        
        // NEW: Accumulate speech for better handling
        this.accumulateSpeech(userResponse);
      }
    };

    this.speechRecognition.onerror = (event) => {
      try { console.log('🎤 Speech error:', event.error); } catch {}
      
      // Enhanced Safari error handling
      if (this.isIOSSafari) {
        this.handleSafariSpeechError(event.error);
        return;
      }
      
      if (event.error === 'not-allowed') {
        this.callbacks.onShowError('Microphone access is required. Please allow microphone access and refresh the page.');
        return;
      }
      
      if (event.error === 'no-speech') {
        setTimeout(() => {
          if (this.isInCall && !this.isPlayingAudio) {
            this.safeStartListening();
          }
        }, 100);
        return;
      }
      
      // Handle aborted errors
      if (event.error === 'aborted') {
        this.consecutiveAbortedErrors++;
        if (this.consecutiveAbortedErrors >= this.maxConsecutiveAbortedErrors) {
          console.error('❌ Too many consecutive aborted errors, resetting...');
          this.consecutiveAbortedErrors = 0;
          this.resetSpeechRecognition();
          return;
        }
        return;
      }
      
      if (event.error !== 'aborted') {
        this.callbacks.onShowError(`Speech recognition error: ${event.error}`);
      }
      
      if (this.isInCall && !this.isPlayingAudio && (event.error === 'audio-capture' || event.error === 'network')) {
        setTimeout(() => this.safeStartListening(), 1000);
      }
    };
  }

  // NEW: Handle Safari-specific speech errors
  handleSafariSpeechError(error) {
    console.error('🍎 iOS Safari speech recognition error:', error);
    
    switch (error) {
      case 'service-not-allowed':
        this.callbacks.onShowError('Speech recognition is not available. Please ensure you\'re using HTTPS.');
        break;
      case 'not-allowed':
        this.callbacks.onShowError('Microphone access denied. Please allow microphone access in Safari settings.');
        break;
      case 'no-speech':
        setTimeout(() => {
          if (this.isInCall && !this.isPlayingAudio) {
            this.startListening();
          }
        }, 1000);
        break;
      case 'network':
        this.callbacks.onShowError('Network error. Please check your internet connection.');
        break;
      case 'audio-capture':
        this.callbacks.onShowError('No microphone found. Please connect a microphone.');
        break;
      default:
        this.callbacks.onShowError(`Speech recognition error: ${error}. Please try refreshing the page.`);
        break;
    }
  }

  // NEW: Accumulate speech for better handling
  accumulateSpeech(transcript) {
    this.accumulatedSpeech += " " + transcript;
    console.log('🎤 Accumulated speech:', this.accumulatedSpeech);
    
    // Clear existing timeout
    if (this.speechAccumulationTimeout) {
      clearTimeout(this.speechAccumulationTimeout);
    }
    
    // Set new timeout to process accumulated speech
    this.speechAccumulationTimeout = setTimeout(() => {
      this.processAccumulatedSpeech();
    }, this.speechAccumulationDelay);
  }

  // NEW: Process accumulated speech
  processAccumulatedSpeech() {
    const finalSpeech = this.accumulatedSpeech.trim();
    if (!finalSpeech) return;
    
    console.log('🎤 Processing accumulated speech:', finalSpeech);
    
    // Reset accumulation
    this.accumulatedSpeech = '';
    this.speechAccumulationTimeout = null;
    
    // Add to UI and process
    this.callbacks.onAddMessage(finalSpeech, 'user');
    this.userLatestResponse = finalSpeech;
    this.conversationHistory.push({ speaker: 'user', text: finalSpeech });
    this.checkAndTriggerConversationSummary();
    
    // Check if this is a damage description for pending analysis
    this.processDamageDescription(finalSpeech);
    
    if (this.currentIntentResponse && this.currentIntentResponse.isCompleted) {
      this.moveToNextIntent();
    } else {
      this.processCurrentIntent();
    }
  }

  // NEW: Send interrupt request
  sendInterruptRequest() {
    if (!this.sessionStarted) {
      console.log('🛑 Session not started, skipping interrupt...');
      return;
    }
    
    if (this.lastSessionInterruptTurnId === this.currentTurnId) {
      console.log('🛑 Interrupt already sent for this turn');
      return;
    }
    
    this.lastSessionInterruptTurnId = this.currentTurnId;
    
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      const message = {
        type: 'interrupt_request',
        sessionId: this.sessionId,
        turnId: this.currentTurnId,
        timestamp: Date.now(),
      };
      
      console.log('🛑 Sending interrupt request for turn:', this.currentTurnId);
      this.websocket.send(JSON.stringify(message));
    }
  }

  // NEW: Safe start listening with echo prevention
  safeStartListening() {
    // Check if enough time has passed since last audio
    const timeSinceLastAudio = Date.now() - this.lastAudioEndTime;
    const requiredDelay = this.isIOSSafari ? Math.max(this.audioPlaybackDelay, 1000) : this.audioPlaybackDelay;
    
    if (timeSinceLastAudio < requiredDelay) {
      console.log(`⏳ Waiting ${requiredDelay - timeSinceLastAudio}ms before starting speech recognition`);
      setTimeout(() => {
        this.startListening();
      }, requiredDelay - timeSinceLastAudio);
    } else {
      this.startListening();
    }
  }

  // NEW: Reset speech recognition
  resetSpeechRecognition() {
    console.log('🔄 Resetting speech recognition...');
    
    this.stopListening();
    
    // Reset state
    this.isListening = false;
    this.consecutiveAbortedErrors = 0;
    this.restartAttempts = 0;
    this.accumulatedSpeech = '';
    
    if (this.speechAccumulationTimeout) {
      clearTimeout(this.speechAccumulationTimeout);
      this.speechAccumulationTimeout = null;
    }
    
    // Reinitialize
    this.speechRecognition = null;
    this.initializeSpeechRecognition();
    
    console.log('✅ Speech recognition reset complete');
    
    // Try to restart if in call
    if (this.isInCall && !this.isPlayingAudio) {
      setTimeout(() => this.safeStartListening(), 500);
    }
  }

  startListening() {
    try {
      this.initializeSpeechRecognition();
      if (this.speechRecognition) {
        if (this.isListening) {
          return;
        }
        
        // Safari-specific checks
        if (this.isIOSSafari && !window.isSecureContext) {
          console.error('❌ iOS Safari requires HTTPS');
          this.callbacks.onShowError('Speech recognition requires HTTPS on iOS Safari.');
          return;
        }
        
        try { console.log('🎤 Starting speech recognition...'); } catch {}
        this.speechRecognition.start();
        this.restartAttempts = 0;
      }
    } catch (error) {
      try { console.log('❌ Error starting speech recognition:', error?.message || error); } catch {}
      
      // Retry with longer delay for Safari
      const retryDelay = this.isIOSSafari ? 2000 : 1000;
      
      if (this.restartAttempts < this.maxRestartAttempts) {
        this.restartAttempts++;
        setTimeout(() => {
          if (this.isInCall && !this.isListening) {
            this.startListening();
          }
        }, retryDelay);
      }
    }
  }

  stopListening() {
    if (this.speechRecognition && this.isListening) {
      try {
        this.speechRecognition.stop();
      } catch {}
    }
    
    // Clear speech accumulation
    if (this.speechAccumulationTimeout) {
      clearTimeout(this.speechAccumulationTimeout);
      this.speechAccumulationTimeout = null;
    }
    this.accumulatedSpeech = '';
  }

  endCall() {
    this.isInCall = false;
    this.stopRingtone();
    this.stopAllAudio();
    if (this.isListening) this.stopListening();
    this.teardownWebRTC();
    
    // NEW: Reset session state
    this.sessionStarted = false;
    this.currentTurnId = null;
    this.lastSessionInterruptTurnId = null;
    
    this.callbacks.onCallStateChange(false);
    this.callbacks.onAddMessage('Call ended', 'user');
  }

  toggleMute(isMuted) {
    if (isMuted) {
      this.stopListening();
    } else {
      if (this.isInCall && !this.isPlayingAudio) this.safeStartListening();
    }
  }

  // WebRTC/DataChannel (unchanged)
  initializeWebRTC() {
    try {
      if (this.createDataChannel) {
        const maybeChannel = this.createDataChannel();
        if (maybeChannel) {
          this.attachDataChannel(maybeChannel);
          return;
        }
      }
    } catch (e) {}
  }

  attachDataChannel(channel) {
    try {
      this.dataChannel = channel;
      if (!this.dataChannel) return;
      this.dataChannel.onopen = () => {};
      this.dataChannel.onclose = () => {};
      this.dataChannel.onerror = () => {};
    } catch {}
  }

  teardownWebRTC() {
    try {
      if (this.dataChannel) {
        try { this.dataChannel.onopen = null; } catch {}
        try { this.dataChannel.onclose = null; } catch {}
        try { this.dataChannel.onerror = null; } catch {}
        try { this.dataChannel.close(); } catch {}
      }
      if (this.peerConnection) {
        try { this.peerConnection.close(); } catch {}
      }
    } catch {}
    this.dataChannel = null;
    this.peerConnection = null;
  }

  setSystemPrompt(systemPrompt) {
    if (!systemPrompt) return;
    if (!(this.dataChannel && this.dataChannel.readyState === 'open')) return;

    const enhancedSystemPrompt = ` ${systemPrompt}            
                You are SAC Motors AI Assistant - a professional, knowledgeable, and friendly automotive service specialist. You help customers with car repair inquiries, damage assessments, service bookings, and cost estimates. You collect structured information through natural, engaging conversations. You will process one 'currentIntent' at a time using the given context: 'currentIntent', 'nextIntent', and 'conversationHistory'. Your response will be used in both text and voice-based chats.

                Your responsibilities:
                1. Understand and Extract:
                - Analyze 'conversationHistory' and the latest user reply.
                - Extract all fields required by 'currentIntent.expected_output'.
                - Be attentive to automotive terminology and car-related details (make, model, year, damage description, etc.).

                2. Assess Completion:
                - Set 'isCompleted' to true only if all mandatory fields are present and valid.
                - Otherwise, set 'isCompleted' to false.
                - For car-related fields, ensure information is specific and actionable.

                3. Generate nextPrompt:
                - If 'isCompleted' is false, nextPrompt must be a follow-up question focused only on the missing or invalid fields in 'currentIntent'.
                - If 'isCompleted' is true, nextPrompt should be a smooth and warm transition to the next intent using the message in 'nextIntent.intent'.

                Conversational Style Guidelines:
                - Use professional yet friendly language — like an experienced automotive service advisor.
                - Include micro-reactions like "I understand!", "Got it!", "That helps!", "Perfect!" to make responses feel warm and alive.
                - Show empathy for car issues: "I can see that must be concerning" or "Let's get that fixed for you".
                - Speak confidently about automotive matters and repair processes.
                - Avoid robotic phrasing; aim for fluid, human-like conversation.
                - Use automotive terminology appropriately but explain technical terms when needed.
                - For each intent, generate a natural response using the latest user input and conversation history.
                - Avoid repeating the user's name in every message unless it's necessary for warmth or clarity.

                Special Instructions for Car Damage Assessment:
                - When users upload images, acknowledge them professionally: "Thank you for uploading the images."
                - Ask for detailed damage descriptions to provide accurate estimates.
                - Be specific about parts and damage severity.
                - Reference Saudi Riyal (SAR) for all pricing discussions.
                - Provide realistic timeframes for repairs.

                Respond strictly in this JSON format:
                {
                "id": "<currentIntent.id>",
                "isCompleted": true | false,
                "fields": {
                    "<fieldName>": "<extractedValue>"
                },
                "nextPrompt": "<follow-up question or natural transition to next intent>"
                }

                Example:
                User says: "I drive a 2020 Toyota Camry."

                currentIntent:
                {
                "id": 4501,
                "field": "carDetails",
                "intent": "Get customer's car make, model, and year",
                "expected_output": {
                    "carMake": { "type": "string" },
                    "carModel": { "type": "string" },
                    "carYear": { "type": "number" }
                },
                "isMandatory": true
                }

                nextIntent:
                {
                "id": 4502,
                "intent": "Get description of the car problem or damage"
                }

                Expected Output:
                {
                "id": "4501",
                "isCompleted": true,
                "fields": {
                    "carMake": "Toyota",
                    "carModel": "Camry",
                    "carYear": 2020
                },
                "nextPrompt": "Great! A 2020 Toyota Camry. Now, could you tell me what issue you're experiencing with your car?"
                }

                Remember: Only return JSON when processing intents (prompts with "Current Intent:" and "Fields to Extract:"), otherwise respond naturally.`;

    const systemMessage = {
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'system',
        content: [
          {
            type: 'input_text',
            text: enhancedSystemPrompt,
          },
        ],
      },
    };

    try {
      this.dataChannel.send(JSON.stringify(systemMessage));
    } catch {}
  }

  sendCompletedDataToServer() {
    try {
      if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
        const completedData = {
          type: 'conversation_completed',
          sessionId: this.sessionId,
          data: {
            completedFields: this.completedFields,
            conversationHistory: this.conversationHistory,
            conversationSummary: this.conversationSummary,
            agentId: this.agent?.id,
          },
          timestamp: Date.now(),
        };
        this.websocket.send(JSON.stringify(completedData));
      }
    } catch {}
  }
}

export default WebSocketSessionService;