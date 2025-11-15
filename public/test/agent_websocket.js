class AgentApp {
    constructor() {
        this.sessionId = null;
        this.userId = null;
        this.userEmail = null;
        this.agentId = null; // Agent ID from URL query parameter
        this.isInCall = false;
        this.isListening = false;
        this.isSpeaking = false;
        this.speechRecognition = null;
        this.websocket = null;
        this.audioQueue = [];
        this.messageQueue = [];
        this.isPlayingAudio = false;
        this.currentAudioElement = null; // Track currently playing audio element
        this.turnId = 0;
        this.currentTurnId = null;
        this.lastSessionInterruptTurnId = null;
        this.sessionStarted = false;

        // Echo prevention and audio coordination
        this.audioPlaybackDelay = 500; // Delay before restarting speech recognition after audio
        this.echoPreventionTimeout = null;
        this.lastAudioEndTime = 0;

        // Speech recognition restart management
        this.restartAttempts = 0;
        this.maxRestartAttempts = 5;
        this.restartBackoffDelay = 1000; // Start with 1 second
        this.maxRestartBackoffDelay = 10000; // Max 10 seconds
        this.isRestarting = false;
        this.consecutiveAbortedErrors = 0;
        this.maxConsecutiveAbortedErrors = 3;

        // System readiness management
        this.isSystemReady = false;
        this.readinessDelay = 500; // Reduced to 500ms for better responsiveness
        this.readinessTimeout = null;
        this.bufferedUserInputs = []; // Buffer for early user inputs
        this.isFirstStartup = true; // Track if this is the first startup

        // Pause detection and speech analysis
        this.pauseDetectionEnabled = true;
        this.pauseThreshold = 1500; // 1.5 seconds of silence to consider as pause
        this.endOfSpeechThreshold = 3000; // 3 seconds of silence to consider as end of speech (increased from 3s)
        this.thinkingPauseThreshold = 4000; // 4 seconds for thinking pause
        this.interimPauseThreshold = 800; // 800ms without interim results to consider pause
        this.lastInterimResultTime = 0;
        this.lastFinalResultTime = 0;
        this.silenceStartTime = 0;
        this.isInPause = false;
        this.isInThinkingPause = false;
        this.pauseDetectionTimeout = null;
        this.interimResultsBuffer = [];
        this.confidenceThreshold = 0.7; // Minimum confidence to consider speech complete
        this.minSpeechDuration = 500; // Minimum speech duration in ms
        this.speechStartTime = 0;
        this.isSpeaking = false;

        // Progressive feedback system
        this.pauseFeedbackLevel = 0; // 0: none, 1: pause detected, 2: thinking, 3: final call
        this.lastFeedbackUpdate = 0;
        this.feedbackUpdateInterval = 2000; // Update feedback every 2 seconds

        // Intent-based conversation state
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

        // Conversation summary management
        this.conversationSummaryThreshold = 5; // Trigger summary after 5 conversations
        this.lastSummaryLength = 0; // Track when last summary was generated

        // Extract agent ID from URL query parameter
        this.extractAgentIdFromURL();

        // DOM elements
        this.elements = {};
        this.initializeElements();
        this.setupEventListeners();
        this.initializeSpeechRecognition();
        this.initializeMicrophone(); // Initialize microphone

        console.log('🎯 Agent App initialized with intent-based approach');
        if (this.agentId) {
            console.log('🤖 Agent ID from URL:', this.agentId);
        } else {
            console.warn('⚠️ No agent ID found in URL query parameters');
        }

        // Speech accumulation system
        this.accumulatedSpeech = ''; // Accumulate speech segments        
        this.speechAccumulationTimeout = null; // Timeout for speech accumulation
        this.speechAccumulationDelay = 3000; // Wait 3 seconds after last speech before processing
        this.lastSpeechTime = 0; // Track when we last received speech
    }

    initializeElements() {
        // Welcome screen elements
        this.elements.welcomeScreen = document.getElementById('welcomeScreen');
        this.elements.callButton = document.getElementById('callButton');

        // Modal elements
        this.elements.onboardingModal = document.getElementById('onboardingModal');
        this.elements.onboardingForm = document.getElementById('onboardingForm');
        this.elements.userEmailInput = document.getElementById('userEmail');
        this.elements.microphoneConsent = document.getElementById('microphoneConsent');
        this.elements.proceedButton = document.getElementById('proceedButton');
        this.elements.cancelButton = document.getElementById('cancelButton');

        // Voice interface elements
        this.elements.voiceInterface = document.getElementById('voiceInterface');
        this.elements.connectionIndicator = document.getElementById('connectionIndicator');
        this.elements.connectionText = document.getElementById('connectionText');
        this.elements.sessionId = document.getElementById('sessionId');
        this.elements.endSessionButton = document.getElementById('endSessionButton');
        this.elements.conversation = document.getElementById('conversation');
        this.elements.stopListeningBtn = document.getElementById('stopListeningBtn');

        // Message containers
        this.elements.errorContainer = document.getElementById('errorContainer');
        this.elements.errorText = document.getElementById('errorText');
        this.elements.successContainer = document.getElementById('successContainer');
        this.elements.successText = document.getElementById('successText');
    }

    async initializeMicrophone() {
        try {
            // Request microphone access with echo cancellation settings
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: false,
                    sampleRate: 48000,
                    channelCount: 1
                }
            });

            console.log('🎤 Microphone initialized with echo cancellation');

            // Store the stream for potential future use
            this.microphoneStream = stream;

            // Stop the stream immediately as we only need it for initialization
            stream.getTracks().forEach(track => track.stop());

        } catch (error) {
            console.error('❌ Error initializing microphone:', error);
            // Don't show error to user as speech recognition will handle this
        }
    }

    setupEventListeners() {
        // Call button click
        this.elements.callButton.addEventListener('click', () => {
            this.showOnboardingModal();
        });

        // Modal form events
        this.elements.onboardingForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleProceed();
        });

        this.elements.cancelButton.addEventListener('click', () => {
            this.hideOnboardingModal();
        });

        // Form validation
        this.elements.userEmailInput.addEventListener('input', () => {
            this.validateForm();
        });

        this.elements.microphoneConsent.addEventListener('change', () => {
            this.validateForm();
        });

        // Voice interface events
        this.elements.endSessionButton.addEventListener('click', () => {
            this.endSession();
        });

        this.elements.stopListeningBtn.addEventListener('click', () => {
            this.endSession();
        });

        // Add keyboard shortcut for reset (Ctrl+R or Cmd+R)
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
                e.preventDefault();
                console.log('🔄 Manual reset triggered via keyboard shortcut');
                this.resetSpeechRecognition();
                if (this.isInCall && !this.isPlayingAudio) {
                    setTimeout(() => {
                        this.safeStartListening();
                    }, 500);
                }
            }
        });

        // Error close button
        const errorCloseBtn = this.elements.errorContainer.querySelector('.error-close');
        if (errorCloseBtn) {
            errorCloseBtn.addEventListener('click', () => {
                this.hideError();
            });
        }

        // Window/tab close events for audio cleanup
        window.addEventListener('beforeunload', (event) => {
            console.log('🔄 Window/tab closing, cleaning up audio...');
            this.cleanupAllAudio();
            // Ensure prompt to give time for cleanup
            event.preventDefault();
            event.returnValue = '';
        });

        window.addEventListener('pagehide', () => {
            console.log('🔄 Page hiding, cleaning up audio...');
            this.cleanupAllAudio();
        });

        window.addEventListener('unload', () => {
            console.log('🔄 Page unloading, final audio cleanup...');
            this.cleanupAllAudio();
        });
    }

    validateForm() {
        const email = this.elements.userEmailInput.value.trim();
        const consent = this.elements.microphoneConsent.checked;
        const isValid = email && this.isValidEmail(email) && consent;

        this.elements.proceedButton.disabled = !isValid;
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    showOnboardingModal() {
        this.elements.onboardingModal.style.display = 'flex';
        this.elements.userEmailInput.focus();
    }

    hideOnboardingModal() {
        this.elements.onboardingModal.style.display = 'none';
        this.elements.onboardingForm.reset();
        this.elements.proceedButton.disabled = true;
        // Reset proceed button label/spinner visibility
        const text = this.elements.proceedButton.querySelector('.btn-text');
        const loadingSpinner = this.elements.proceedButton.querySelector('.btn-loading');
        if (text) text.style.display = '';
        if (loadingSpinner) loadingSpinner.style.display = 'none';
    }

    async handleProceed() {
        const email = this.elements.userEmailInput.value.trim();
        const consent = this.elements.microphoneConsent.checked;

        if (!email || !this.isValidEmail(email) || !consent) {
            this.showError('Please provide a valid email and consent to microphone access.');
            return;
        }

        this.userEmail = email;
        this.setLoadingState(true);

        try {
            await this.initializeSession();
        } catch (error) {
            console.error('Session initialization error:', error);
            this.showError('Failed to initialize session. Please try again.');
            this.setLoadingState(false);
        }
    }

    setLoadingState(loading) {
        const btn = this.elements.proceedButton;
        const text = btn.querySelector('.btn-text');
        const loadingSpinner = btn.querySelector('.btn-loading');

        if (loading) {
            btn.classList.add('loading');
            btn.disabled = true;
            if (text) text.style.display = 'none';
            if (loadingSpinner) loadingSpinner.style.display = 'inline-block';
        } else {
            btn.classList.remove('loading');
            btn.disabled = false;
            if (text) text.style.display = '';
            if (loadingSpinner) loadingSpinner.style.display = 'none';
        }
    }

    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    generateUserId() {
        return 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    getTurnId() {
        this.turnId++;
        return this.turnId;
    }

    extractAgentIdFromURL() {
        const urlParams = new URLSearchParams(window.location.search);
        this.agentId = urlParams.get('agentId');

        if (!this.agentId) {
            console.warn('⚠️ No agentId query parameter found in URL');
            console.log('💡 Expected URL format: agent.html?agentId=<agent_id>');
        }
    }

    async initializeSession() {
        try {
            // Close the onboarding modal
            this.hideOnboardingModal();

            this.sessionId = this.generateSessionId();
            this.userId = this.generateUserId();

            console.log('🔗 Initializing session:', this.sessionId);

            // Get WebSocket URL
            const wsUrl = this.getWebSocketUrl();
            console.log('🔗 Connecting to WebSocket:', wsUrl);

            // Connect to WebSocket
            this.websocket = new WebSocket(`${wsUrl}?sessionId=${this.sessionId}&userEmail=${encodeURIComponent(this.userEmail)}`);

            this.websocket.onopen = () => {
                console.log('🔗 WebSocket connected');
                this.updateConnectionStatus('connecting', 'Connecting...');
                setTimeout(() => {
                    this.sendClientReady();
                }, 1000);
            };

            this.websocket.onmessage = (event) => {
                try {
                    this.updateConnectionStatus('connected', 'Connected');
                    const message = JSON.parse(event.data);
                    this.sessionStarted = false;
                    this.handleWebSocketMessage(message);

                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                }
            };

            this.websocket.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.showError('Connection error. Please try again.');
                this.updateConnectionStatus('disconnected', 'Connection failed');
            };

            this.websocket.onclose = () => {
                console.log('WebSocket connection closed');
                this.updateConnectionStatus('disconnected', 'Disconnected');
            };

        } catch (error) {
            console.error('Session initialization error:', error);
            throw error;
        }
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



    sendClientReady() {
        if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
            const request = {
                type: 'client_ready_request',
                sessionId: this.sessionId,
                data: {
                    agentId: this.agentId, // Include agent ID from URL
                    userEmail: this.userEmail // Include user email
                },
                timestamp: Date.now(),
            };

            console.log('✅ Sending client ready request:', request);
            this.websocket.send(JSON.stringify(request));
            this.showVoiceInterface();
        }
    }

    // Websocket Message Handlers
    handleWebSocketMessage(message) {
        console.log('📡 Received WebSocket message:', message);

        switch (message.type) {


            case 'client_ready_response':
                this.handleClientReadyResponse(message);
                this.isInCall = true;
                break;

            case 'ai_response':
                let data = message.data;
                console.log('🤖 Processing AI response:', data);
                if (data.turnId !== this.currentTurnId) {
                    console.log('🛑 AI response for old turn, skipping');
                    return;
                }
                if (data.intentResponse) {
                    this.processIntentResponse(data.intentResponse);
                }
                // Queue paired text+audio for synchronized playback
                if (data.audio) {
                    const paired = { audioBase64: data.audio, text: data.text || null };
                    this.queueAudioWithMessage(paired);
                } else if (data.text) {
                    // No audio: show text immediately
                    this.addMessage(data.text, 'ai');
                }
                break;

            case 'conversation_summary_response':
                this.handleConversationSummaryResponse(message);
                break;

            case 'audio':
                if (message.data && message.data.audio) {
                    const paired = { audioBase64: message.data.audio, text: message.data.text || null };
                    this.queueAudioWithMessage(paired);
                } else {
                    console.warn('⚠️ Audio message received but no audio data found:', message);
                }
                break;

            case 'tts_response':
                if (message.data && message.data.audio) {
                    const paired = { audioBase64: message.data.audio, text: message.data.text || null };
                    this.queueAudioWithMessage(paired);
                } else {
                    console.warn('⚠️ TTS response received but no audio data found:', message);
                }
                break;

            case 'error':
                this.showError(message.data?.message || 'An error occurred');
                break;

            case 'status':
                console.log('📊 Status:', message.data?.message);
                break;

            default:
                console.log('📡 Unknown message type:', message.type);
        }
    }



    handleConversationSummaryResponse(message) {
        console.log('📊 Processing conversation summary response:', message);

        try {
            if (message.data && message.data.summary) {
                const summary = message.data.summary;
                console.log('📊 Conversation summary received:', summary);

                // Add the summary to conversationSummary array
                this.conversationSummary.push(summary);

                // Remove the conversations that were summarized from conversationHistory
                // Keep only the conversations after the last summary point
                const conversationsToRemove = this.lastSummaryLength;
                if (conversationsToRemove > 0 && this.conversationHistory.length >= conversationsToRemove) {
                    console.log(`📊 Removing ${conversationsToRemove} summarized conversations from history`);
                    this.conversationHistory = this.conversationHistory.slice(conversationsToRemove);
                    console.log(`📊 Conversation history now has ${this.conversationHistory.length} entries`);
                }

            } else {
                console.error('❌ Conversation summary response missing summary data');
            }
        } catch (error) {
            console.error('❌ Error processing conversation summary response:', error);
        }
    }

    handleClientReadyResponse(message) {
        console.log('🤖 Processing client ready response:', message);

        try {
            if (message.data && message.data.agent) {
                // Store agent configuration
                this.agent = message.data.agent;
                console.log('🤖 Agent configuration received:', this.agent);

                // Check user information to determine flow
                this.user = message.data.userInfo;
                const isReturningUser = this.user && this.user.hasInteractedBefore;

                console.log('👤 User info:', this.user);
                console.log('🔄 Is returning user:', isReturningUser);

                this.startConversation();


                // Enable End Session button now that the session is active
                if (this.elements && this.elements.stopListeningBtn) {
                    this.elements.stopListeningBtn.disabled = false;
                }
            } else {
                console.error('❌ Invalid client ready response format');
                this.showError('Invalid client ready response format');
            }
        } catch (error) {
            console.error('❌ Error processing client ready response:', error);
            this.showError('Error processing client ready response: ' + error.message);
        }
    }

    // Starts the conversation
    startConversation() {
        console.log('Starting conversation with agent');

        // Step 1: Get the sections
        let sections = this.agent.sections;
        // Remove the first section if the user has interacted before - Assuming first section is the introduction.
        //if (this.user.hasInteractedBefore) {
        //    sections = sections.slice(1);
        //}

        // Store sections for sequential processing
        this.remainingSections = sections.filter(section =>
            section.intents && section.intents.length > 0
        );
        console.log(`🎯 Starting conversation with ${this.remainingSections.length} sections`);

        this.processSection();
    }

    // Section processing 
    processSection() {
        if (!this.remainingSections || this.remainingSections.length === 0) {
            console.log('✅ All sections completed');
            this.completeConversation();
            return;
        }

        const section = this.remainingSections.shift();
        console.log(`🎯 Processing section: ${section.name}`);

        this.startSectionIntents(section);
    }



    startSectionIntents(section) {
        console.log('🎯 Starting section intents for section:', section.name);

        if (!section.intents || section.intents.length === 0) {
            console.log('✅ Section completed, no intents to process');
            return;
        }

        // Handle section introduction
        if (section.introduction) {
            console.log('🎯 Section introduction:', section.introduction);
            //this.addMessage(section.introduction, 'ai');
        }

        // Set current section and start with first intent
        this.currentSection = section;
        this.currentIntent = section.intents[0];
        this.intentRetryCount = 0;

        console.log('🎯 Starting first intent:', this.currentIntent.intent);
        this.processCurrentIntent();
    }

    processCurrentIntent() {
        if (!this.currentIntent) {
            console.error('❌ No current intent to process');
            return;
        }

        console.log('🎯 Processing intent:', this.currentIntent.intent);

        // Get next intent for context
        const nextIntent = this.getNextIntent();

        // Format the prompt according to the intent-based implementation
        const prompt = this.formatIntentPrompt(this.currentIntent, nextIntent, this.currentSection?.guidelines);

        console.log('🎯 Prompt:', prompt);

        // Send to LLM
        this.sendIntentToLLM(prompt);
    }

    formatIntentPrompt(currentIntent, nextIntent, guidelines) {
        let prompt = `Intent ID:\n${currentIntent.id}\n\n`;
        prompt += `Current Intent:\n${currentIntent.intent}\n\n`;

        // Add fields to extract
        if (currentIntent.fieldsToExtract && currentIntent.fieldsToExtract.length > 0) {
            prompt += `Fields to Extract:\n`;
            currentIntent.fieldsToExtract.forEach(field => {
                prompt += `- ${field.name}: ${field.description}`;
                if (field.example) {
                    prompt += ` (e.g., ${field.example})`;
                }
                prompt += `\n`;
            });
        }
        else {
            prompt += `No fields to extract\n`;
        }

        // Is mandatory

        prompt += `\nIs Mandatory:\n${currentIntent.isMandatory}\n`;


        // Add context
        if (currentIntent?.context) {
            prompt += `\nContext:\n${currentIntent.context}\n`;
        }

        // Add next intent info
        if (nextIntent) {
            prompt += `\nNext Intent:\n${nextIntent.intent}\n`;
        } else {
            prompt += `\nNext Intent:\nNone\n`;
        }

        // Add conversation history
        prompt += `\nConversation so far:\n${this.formatConversationHistory()}\n`;

        // User's latest response
        if (this.userLatestResponse) {
            prompt += `\nUser's latest response:\n${this.userLatestResponse}\n`;
        }

        // Guidelines
        if (guidelines) {
            prompt += `\nGuidelines:\n${guidelines}`
        }

        return prompt;
    }

    getNextIntent() {
        if (!this.currentSection || !this.currentSection.intents) {
            return null;
        }

        let currentIndex = this.currentSection.intents.findIndex(intent => intent.id === this.currentIntent.id);
        if (currentIndex === -1 || currentIndex >= this.currentSection.intents.length - 1) {
            return null;
        }
        return this.currentSection.intents[currentIndex + 1];
    }

    formatConversationHistory() {
        let formattedHistory = [];

        // Add conversation summaries first
        if (this.conversationSummary.length > 0) {
            formattedHistory.push("=== CONVERSATION SUMMARIES ===");
            this.conversationSummary.forEach((summary, index) => {
                formattedHistory.push(`Summary ${index + 1}: ${summary}`);
            });
            formattedHistory.push(this.conversationSummary[0]);
            formattedHistory.push("=== RECENT CONVERSATION ===");
        }

        // Add recent conversation history
        if (this.conversationHistory.length === 0) {
            if (formattedHistory.length === 0) {
                return "None";
            } else {
                return formattedHistory.join('\n');
            }
        }

        const recentConversations = this.conversationHistory.map(entry =>
            `${entry.speaker}: ${entry.text}`
        );

        formattedHistory = formattedHistory.concat(recentConversations);
        return formattedHistory.join('\n');
    }

    checkAndTriggerConversationSummary() {
        const currentLength = this.conversationHistory.length;

        // Check if we've reached the threshold and haven't already summarized this batch
        if (currentLength >= this.conversationSummaryThreshold &&
            currentLength > this.lastSummaryLength) {

            console.log(`📊 Conversation history reached ${currentLength} entries, triggering summary`);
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
                    agentId: this.agent?.id
                },
                timestamp: Date.now()
            };

            console.log('📤 Sending conversation summary request:', summaryRequest);
            this.websocket.send(JSON.stringify(summaryRequest));
        } else {
            console.error('WebSocket not available for sending conversation summary request');
        }
    }

    sendIntentToLLM(text) {
        if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
            this.currentTurnId = this.getTurnId();
            console.log(`🔍 Sending intent to LLM: ${text} for turnId: ${this.currentTurnId}`);
            const message = {
                type: 'user_message',
                sessionId: this.sessionId,
                turnId: this.currentTurnId,
                data: text,
                timestamp: Date.now(),
            };
            this.sessionStarted = true;
            this.sendWebSocketMessage(message);
        } else {
            this.showError('Connection not ready. Please try again.');
        }
    }

    sendWebSocketMessage(message) {
        if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
            this.websocket.send(JSON.stringify(message));
        } else {
            this.showError('Connection not ready. Please try again.');
        }
    }

    processIntentResponse(intentResponse) {
        console.log('🎯 Processing intent response:', intentResponse);

        try {
            this.currentIntentResponse = intentResponse;
            const { id, isCompleted, fields, nextPrompt } = this.currentIntentResponse;

            // Store completed fields
            if (isCompleted && fields) {
                this.completedFields = { ...this.completedFields, ...fields };
                console.log('✅ Fields completed:', fields);
                console.log('📊 Total completed fields:', this.completedFields);

                // Show updated collected information if we have fields
                if (Object.keys(this.completedFields).length > 0) {
                    this.updateCollectedInformation();
                }
            }


            // Add to conversation history
            if (nextPrompt) {
                this.conversationHistory.push({
                    speaker: 'agent',
                    text: nextPrompt
                });

                // Check if we need to trigger conversation summary
                this.checkAndTriggerConversationSummary();
            }

        } catch (error) {
            console.error('❌ Error processing intent response:', error);
            this.showError('Error processing intent response: ' + error.message);
        }
    }

    moveToNextIntent() {
        console.log('🎯 Moving to next intent');

        if (!this.currentSection || !this.currentSection.intents) {
            console.log('❌ No current section or intents available');
            this.moveToNextSection();
            return;
        }

        if (!this.currentIntent) {
            console.log('❌ No current intent available');
            this.moveToNextSection();
            return;
        }

        const currentIndex = this.currentSection.intents.findIndex(intent => intent.id === this.currentIntent.id);
        console.log(`🎯 Current intent index: ${currentIndex}, total intents: ${this.currentSection.intents.length}`);

        if (currentIndex === -1) {
            console.log('❌ Current intent not found in section');
            this.moveToNextSection();
            return;
        }

        if (currentIndex >= this.currentSection.intents.length - 1) {
            // No more intents in this section
            console.log('✅ No more intents in current section, moving to next section');
            this.moveToNextSection();
            return;
        }

        // Move to next intent in current section
        this.currentIntent = this.currentSection.intents[currentIndex + 1];
        this.intentRetryCount = 0;

        console.log('🎯 Moving to next intent:', this.currentIntent.intent);
        this.processCurrentIntent();
    }

    moveToNextSection() {
        console.log('🎯 Moving to next section');

        // Clear current section and intent
        this.currentSection = null;
        this.currentIntent = null;
        this.intentRetryCount = 0;

        // Process next section in the queue
        this.processSection();
    }

    completeConversation() {
        console.log('✅ Conversation completed!');
        console.log('📊 Final completed fields:', this.completedFields);

        // Send completed data to server for storage
        this.sendCompletedDataToServer();

        // Show completion message
        const completionMessage = "Great! I've collected all the information I need. Thank you for sharing that with me!";
        this.convertTextToSpeech(completionMessage);

        // Show collected information as a structured message
        this.showCollectedInformation();
    }

    showCollectedInformation() {
        if (!this.completedFields || Object.keys(this.completedFields).length === 0) {
            return;
        }

        // Create HTML for collected information
        const collectedInfoHTML = this.createCollectedInfoHTML();

        // Add as a special AI message
        this.addCollectedInfoMessage(collectedInfoHTML);
    }

    createCollectedInfoHTML() {
        const fields = this.completedFields;
        const fieldNames = Object.keys(fields);

        if (fieldNames.length === 0) {
            return '<div class="collected-info-empty">No information collected yet.</div>';
        }

        let html = '<div class="collected-info-summary">';
        html += '<div class="collected-info-title"><i class="fas fa-clipboard-check"></i> Information Collected</div>';
        html += '<div class="collected-info-fields">';

        fieldNames.forEach(fieldName => {
            const value = fields[fieldName];
            if (value && value.toString().trim() !== '') {
                const formattedFieldName = this.formatFieldName(fieldName);
                html += `
                    <div class="collected-info-field">
                        <span class="field-label">${formattedFieldName}:</span>
                        <span class="field-value">${this.formatFieldValue(value)}</span>
                    </div>
                `;
            }
        });

        html += '</div></div>';
        return html;
    }

    formatFieldName(fieldName) {
        // Convert camelCase or snake_case to Title Case
        return fieldName
            .replace(/([A-Z])/g, ' $1')
            .replace(/_/g, ' ')
            .replace(/^\w/, c => c.toUpperCase())
            .trim();
    }

    formatFieldValue(value) {
        if (typeof value === 'string') {
            return value;
        } else if (typeof value === 'number') {
            return value.toString();
        } else if (Array.isArray(value)) {
            return value.join(', ');
        } else if (typeof value === 'object') {
            return JSON.stringify(value);
        }
        return String(value);
    }

    addCollectedInfoMessage(htmlContent) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai collected-info-message';

        messageDiv.innerHTML = `
            <div class="message-content">
                <i class="fas fa-robot"></i>
                <div class="message-text">
                    ${htmlContent}
                </div>
            </div>
            <div class="message-time">Just now</div>
        `;

        this.elements.conversation.appendChild(messageDiv);
        this.scrollToBottom();
    }

    updateCollectedInformation() {
        // Remove any existing collected info message
        const existingMessage = this.elements.conversation.querySelector('.collected-info-message');
        if (existingMessage) {
            existingMessage.remove();
        }
    }

    sendCompletedDataToServer() {
        if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
            const completedData = {
                type: 'conversation_completed',
                sessionId: this.sessionId,
                data: {
                    completedFields: this.completedFields,
                    conversationHistory: this.conversationHistory,
                    conversationSummary: this.conversationSummary,
                    agentId: this.agent?.id
                },
                timestamp: Date.now()
            };

            console.log('📤 Sending completed data to server:', completedData);
            this.websocket.send(JSON.stringify(completedData));
        }
    }

    showVoiceInterface() {
        this.elements.welcomeScreen.style.display = 'none';
        this.elements.voiceInterface.style.display = 'flex';
        this.elements.sessionId.textContent = this.sessionId;
    }

    convertTextToSpeech(text) {
        try {
            console.log('🔊 Converting text to speech:', text);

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
            console.error('❌ TTS conversion error:', error);
            this.showError('Failed to convert text to speech: ' + error.message);
        }
    }



    // Enqueue audio with its optional text; text is shown only when its audio begins
    queueAudioWithMessage({ audioBase64, text }) {
        if (text) {
            this.messageQueue.push(text);
        } else {
            this.messageQueue.push(null);
        }
        this.audioQueue.push(audioBase64);
        this.processAudioQueue();
    }

    async processAudioQueue() {
        if (this.isPlayingAudio || this.audioQueue.length === 0) {
            return;
        }

        this.isPlayingAudio = true;
        const audioData = this.audioQueue.shift();
        const pendingMessage = (this.messageQueue.length > 0) ? this.messageQueue.shift() : null;

        // Stop speech recognition before playing audio to prevent echo
        this.stopListening();

        try {
            console.log('🔊 Processing audio data, length:', audioData.length);

            if (!audioData || audioData.length < 100) {
                console.error('❌ Audio data too short or invalid');
                this.isPlayingAudio = false;
                this.safeStartListening();
                return;
            }

            // Decode base64 audio data
            const audioBuffer = Uint8Array.from(atob(audioData), c => c.charCodeAt(0));
            console.log('🔊 Decoded audio buffer, size:', audioBuffer.length, 'bytes');

            // Create blob with appropriate MIME type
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

            console.log('🔊 Created audio blob, size:', blob.size, 'bytes, type:', mimeType);

            const audio = new Audio(audioUrl);
            this.currentAudioElement = audio;

            audio.onloadstart = () => console.log('🔊 Audio loading started');
            audio.oncanplay = () => {
                console.log('🔊 Audio can play');
                // When audio becomes playable and just before playing, show its paired text (once)
                if (pendingMessage) {
                    this.addMessage(pendingMessage, 'ai');
                }
            };
            audio.onplay = () => {
                console.log('🔊 Audio started playing');
                // Ensure speech recognition is stopped during playback
                this.stopListening();
            };
            audio.onended = () => {
                console.log('🔊 Audio finished playing');
                URL.revokeObjectURL(audioUrl);
                this.isPlayingAudio = false;
                this.currentAudioElement = null;
                this.lastAudioEndTime = Date.now();

                // Remove status message
                this.removeStatusMessage();

                // Process next audio in queue
                setTimeout(() => this.processAudioQueue(), 100);

                // Restart speech recognition with echo prevention delay
                this.safeStartListening();
            };
            audio.onerror = (error) => {
                console.error('❌ Audio playback error:', error);
                URL.revokeObjectURL(audioUrl);
                this.isPlayingAudio = false;
                this.currentAudioElement = null;

                // Remove status message
                this.removeStatusMessage();

                setTimeout(() => this.processAudioQueue(), 100);

                // Restart speech recognition on error
                this.safeStartListening();
            };

            await audio.play();

        } catch (error) {
            console.error('❌ Error processing audio:', error);
            this.isPlayingAudio = false;

            // Remove status message
            this.removeStatusMessage();

            // If this item had a pending message, still show it to avoid losing context
            if (pendingMessage) {
                this.addMessage(pendingMessage, 'ai');
            }

            setTimeout(() => this.processAudioQueue(), 100);

            // Restart speech recognition on error
            this.safeStartListening();
        }
    }

    initializeSpeechRecognition() {
        // Check if Web Speech API is supported
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            this.showError('Speech recognition is not supported in this browser.');
            return;
        }

        // iOS Safari detection and specific handling
        this.isIOSSafari = this.detectIOSSafari();
        if (this.isIOSSafari) {
            console.log('🍎 iOS Safari detected - applying specific handling');
            this.initializeIOSSafariSpeechRecognition();
            return;
        }

        // Standard speech recognition initialization for other browsers
        this.initializeStandardSpeechRecognition();
    }

    detectIOSSafari() {
        const userAgent = navigator.userAgent;
        const isIOS = /iPad|iPhone|iPod/.test(userAgent);
        const isSafari = /Safari/.test(userAgent) && !/Chrome/.test(userAgent);
        const isWebKit = /WebKit/.test(userAgent);

        // Check for iOS Safari specifically
        const isIOSSafari = isIOS && isSafari && isWebKit;

        console.log('🔍 Browser Detection:', {
            userAgent: userAgent,
            isIOS: isIOS,
            isSafari: isSafari,
            isWebKit: isWebKit,
            isIOSSafari: isIOSSafari
        });

        return isIOSSafari;
    }

    async initializeIOSSafariSpeechRecognition() {
        console.log('🍎 Initializing iOS Safari speech recognition...');

        // Check if we're in a secure context (required for iOS Safari)
        if (!window.isSecureContext) {
            console.error('❌ iOS Safari requires HTTPS for speech recognition');
            this.showError('Speech recognition requires a secure connection (HTTPS). Please use HTTPS to access this application.');
            return;
        }

        // Request microphone permission explicitly for iOS Safari
        try {
            console.log('🎤 Requesting microphone permission for iOS Safari...');
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });

            // Stop the stream immediately - we just needed permission
            stream.getTracks().forEach(track => track.stop());
            console.log('✅ Microphone permission granted for iOS Safari');

            // Initialize speech recognition after permission is granted
            this.initializeStandardSpeechRecognition();

        } catch (error) {
            console.error('❌ iOS Safari microphone permission denied:', error);
            this.showError('Microphone access is required for speech recognition. Please allow microphone access in your browser settings and refresh the page.');
            return;
        }
    }

    initializeStandardSpeechRecognition() {
        console.log('🔧 Initializing standard speech recognition...');

        // Clean up existing speech recognition if it exists
        if (this.speechRecognition) {
            try {
                this.speechRecognition.stop();
            } catch (e) {
                // Ignore errors when stopping
            }
            this.speechRecognition = null;
        }

        // Initialize speech recognition
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.speechRecognition = new SpeechRecognition();

        this.speechRecognition.continuous = true;
        this.speechRecognition.interimResults = true;
        this.speechRecognition.lang = 'en-US';
        this.speechRecognition.maxAlternatives = 1;

        // iOS Safari specific settings
        if (this.isIOSSafari) {
            console.log('🍎 Applying iOS Safari specific settings...');
            // iOS Safari may need different settings
            this.speechRecognition.continuous = false; // iOS Safari works better with non-continuous
            this.speechRecognition.interimResults = false; // Disable interim results for better performance
        }

        this.speechRecognition.onstart = () => {
            console.log('🎤 Speech recognition started');
            this.isListening = true;
            this.consecutiveAbortedErrors = 0; // Reset consecutive aborted errors on successful start

            // Only start readiness delay on first startup or after errors
            // Skip delay after audio playback since echo prevention is already handled
            const timeSinceLastAudio = Date.now() - this.lastAudioEndTime;
            const isAfterAudioPlayback = timeSinceLastAudio < 1000; // Within 1 second of audio ending

            if (this.isFirstStartup || !isAfterAudioPlayback) {
                this.startReadinessDelay();
            } else {
                // Immediately ready after audio playback
                this.setSystemReady();
            }

            // Initialize pause detection
            this.startPauseDetection();
        };

        this.speechRecognition.onend = () => {
            console.log('🔇 Speech recognition ended');
            this.isListening = false;
            this.removeStatusMessage();


            // Stop pause detection
            this.stopPauseDetection();
            this.isSpeaking = false;

            // Only auto-restart if we're in a call, not playing audio, and enough time has passed since last audio
            const timeSinceLastAudio = Date.now() - this.lastAudioEndTime;
            const shouldRestart = this.isInCall &&
                !this.isPlayingAudio &&
                timeSinceLastAudio > this.audioPlaybackDelay &&
                !this.isRestarting;

            if (shouldRestart) {
                console.log('🔄 Auto-restarting speech recognition...');
                this.scheduleRestart();
            } else {
                console.log('🔄 Not restarting - isInCall:', this.isInCall, 'isPlayingAudio:', this.isPlayingAudio, 'timeSinceLastAudio:', timeSinceLastAudio, 'isRestarting:', this.isRestarting);
            }
        };

        this.speechRecognition.onresult = (event) => {
            this.isSpeaking = true;
            this.interruptDetected();
            console.log('🎤 Speech recognition results:', event.results);
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                const confidence = event.results[i][0].confidence || 0;

                if (event.results[i].isFinal && confidence > 0.5) {
                    this.accumulatedSpeech += " " + transcript;
                    console.log('🎤 Accumulated speech:', this.accumulatedSpeech);
                    this.isSpeaking = false;
                    // Add the transcript to the user's message
                    this.addMessage(transcript, 'user');

                    setTimeout(() => {
                        console.log('End of speech detected, processing accumulated speech');
                        this.processAccumulatedSpeech();
                    }, this.endOfSpeechThreshold);
                }
            }
        };
        /*
        this.speechRecognition.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';

            console.log('🎤 Speech recognition results:', event.results);

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                const confidence = event.results[i][0].confidence || 0;

                if (event.results[i].isFinal) {
                    finalTranscript += transcript;
                    this.lastFinalResultTime = Date.now();
                } else {
                    interimTranscript += transcript;
                    // Handle interim results for pause detection
                    this.handleInterimResult(transcript, confidence);
                }
            }

            // Process final results with speech accumulation
            let userResponse = finalTranscript.trim();
            if (userResponse) {
                console.log('🎤 Final transcript received:', userResponse);
                this.addMessage(userResponse, 'user');
                this.accumulateSpeech(userResponse);
            } else if (interimTranscript.trim()) {
                // Handle pause detection for interim results
                this.handleSpeechPause();
            }
        };
        */

        this.speechRecognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);

            // Enhanced error handling for iOS Safari
            if (this.isIOSSafari) {
                this.handleIOSSafariSpeechError(event.error);
                return;
            }

            // Handle not-allowed error (microphone permission denied)
            if (event.error === 'not-allowed') {
                console.error('❌ Microphone permission denied');
                this.showError('Microphone access is required. Please allow microphone access and refresh the page.');
                return;
            }

            // Handle service-not-allowed error (common in iOS Safari)
            if (event.error === 'service-not-allowed') {
                console.error('❌ Speech recognition service not allowed');
                this.showError('Speech recognition service is not allowed. Please check your browser settings and ensure you\'re using HTTPS.');
                return;
            }

            // For no-speech errors, just restart listening without showing error
            if (event.error === 'no-speech') {
                console.log('🔇 No speech detected, continuing to listen...');
                // Restart speech recognition to continue listening
                setTimeout(() => {
                    if (this.isInCall && !this.isPlayingAudio) {
                        this.safeStartListening();
                    }
                }, 100);
                return;
            }

            // Handle aborted errors specifically - these often indicate the recognition object is in a bad state
            if (event.error === 'aborted') {
                this.consecutiveAbortedErrors++;
                console.log(`🔄 Speech recognition aborted (${this.consecutiveAbortedErrors}/${this.maxConsecutiveAbortedErrors} consecutive)`);

                if (this.consecutiveAbortedErrors >= this.maxConsecutiveAbortedErrors) {
                    console.error('❌ Too many consecutive aborted errors, forcing speech recognition reset');
                    this.consecutiveAbortedErrors = 0;
                    this.resetSpeechRecognition();
                    if (this.isInCall && !this.isPlayingAudio) {
                        setTimeout(() => {
                            this.safeStartListening();
                        }, 1000);
                    }
                    return;
                }

                console.log('💡 If this persists, try pressing Ctrl+R (or Cmd+R) to manually reset speech recognition');
                // Don't show error to user for aborted errors
                return;
            }

            // Only show user-facing errors for unexpected issues
            this.showError(`Speech recognition error: ${event.error}`);

            // Auto-restart on other recoverable errors (but not during audio playback)
            if (this.isInCall && !this.isPlayingAudio && !this.isRestarting &&
                (event.error === 'audio-capture' || event.error === 'network')) {
                console.log('🔄 Auto-restarting speech recognition after error...');
                this.scheduleRestart();
            }
        };
    }

    interruptDetected() {
        console.log('🛑 Interrupt detected');
        if (!this.sessionStarted) {
            console.log('🛑 Session not started, skipping interrupt...');
            return;
        }
        
        if(this.lastSessionInterruptTurnId == this.currentTurnId) {
            console.log('🛑 Session interrupt already sent, skipping interrupt...');
            return;
        }            
        this.lastSessionInterruptTurnId = this.currentTurnId;
        const message = {
            type: 'interrupt_request',
            sessionId: this.sessionId,
            turnId: this.currentTurnId,
            timestamp: Date.now(),
        };

        this.sendWebSocketMessage(message);
    }

    handleIOSSafariSpeechError(error) {
        console.error('🍎 iOS Safari speech recognition error:', error);

        switch (error) {
            case 'service-not-allowed':
                this.showError('Speech recognition is not available. Please ensure you\'re using HTTPS and try refreshing the page.');
                break;
            case 'not-allowed':
                this.showError('Microphone access denied. Please allow microphone access in Safari settings and refresh the page.');
                break;
            case 'no-speech':
                // For iOS Safari, restart with a longer delay
                setTimeout(() => {
                    if (this.isInCall && !this.isPlayingAudio) {
                        this.startListening();
                    }
                }, 1000);
                break;
            case 'network':
                this.showError('Network error. Please check your internet connection and try again.');
                break;
            case 'audio-capture':
                this.showError('No microphone found. Please connect a microphone and try again.');
                break;
            default:
                this.showError(`Speech recognition error: ${error}. Please try refreshing the page.`);
                break;
        }
    }

    startListening() {
        console.log('🎤 startListening called - isInCall:', this.isInCall, 'isListening:', this.isListening, 'hasSpeechRecognition:', !!this.speechRecognition, 'isIOSSafari:', this.isIOSSafari);

        // Check if speech recognition is already active
        if (this.isListening) {
            console.log('🎤 Speech recognition already active, skipping...');
            return;
        }

        // Check if speech recognition object is valid
        if (!this.speechRecognition) {
            console.error('❌ Speech recognition not initialized');
            return;
        }

        // iOS Safari specific checks
        if (this.isIOSSafari) {
            // Check if we're in a secure context
            if (!window.isSecureContext) {
                console.error('❌ iOS Safari requires HTTPS for speech recognition');
                this.showError('Speech recognition requires HTTPS on iOS Safari. Please use HTTPS to access this application.');
                return;
            }

            // Check microphone permission for iOS Safari
            if (navigator.permissions) {
                navigator.permissions.query({ name: 'microphone' }).then(permissionStatus => {
                    if (permissionStatus.state === 'denied') {
                        console.error('❌ Microphone permission denied on iOS Safari');
                        this.showError('Microphone access is required. Please allow microphone access in Safari settings and refresh the page.');
                        return;
                    }
                }).catch(error => {
                    console.warn('⚠️ Could not check microphone permission:', error);
                });
            }
        }

        try {
            console.log('🎤 Starting speech recognition...');
            this.speechRecognition.start();
            this.isRestarting = false; // Reset restart flag on successful start
            this.restartAttempts = 0; // Reset restart attempts on successful start
        } catch (error) {
            console.error('❌ Error starting speech recognition:', error);
            this.isRestarting = false; // Reset restart flag on error

            // iOS Safari specific error handling
            if (this.isIOSSafari) {
                if (error.name === 'NotAllowedError') {
                    this.showError('Microphone access denied. Please allow microphone access in Safari settings and refresh the page.');
                    return;
                } else if (error.name === 'NotSupportedError') {
                    this.showError('Speech recognition is not supported in this version of Safari. Please update your browser.');
                    return;
                }
            }

            // Retry after a delay (longer delay for iOS Safari)
            const retryDelay = this.isIOSSafari ? 2000 : 1000;
            setTimeout(() => {
                if (this.isInCall && !this.isListening) {
                    console.log('🔄 Retrying speech recognition start...');
                    this.startListening();
                }
            }, retryDelay);
        }
    }

    scheduleRestart() {
        if (this.isRestarting) {
            console.log('🔄 Already scheduling restart, skipping...');
            return;
        }

        this.isRestarting = true;
        this.restartAttempts++;

        // If we've had multiple failed attempts, try a full reset
        if (this.restartAttempts >= 3) {
            console.log('🔄 Multiple restart attempts failed, performing full reset...');
            setTimeout(() => {
                if (this.isInCall && !this.isPlayingAudio) {
                    this.resetSpeechRecognition();
                    // Try to start listening after reset
                    setTimeout(() => {
                        this.safeStartListening();
                    }, 500);
                } else {
                    console.log('🔄 Skipping reset - not in call or audio is playing');
                    this.isRestarting = false;
                }
            }, 1000);
            return;
        }

        // Calculate backoff delay with exponential increase
        const backoffDelay = Math.min(
            this.restartBackoffDelay * Math.pow(2, this.restartAttempts - 1),
            this.maxRestartBackoffDelay
        );

        console.log(`🔄 Scheduling speech recognition restart (attempt ${this.restartAttempts}/${this.maxRestartAttempts}) in ${backoffDelay}ms`);

        setTimeout(() => {
            if (this.isInCall && !this.isPlayingAudio) {
                console.log('🔄 Attempting to restart speech recognition...');
                this.safeStartListening();
            } else {
                console.log('🔄 Skipping restart - not in call or audio is playing');
                this.isRestarting = false;
            }
        }, backoffDelay);
    }

    safeStartListening() {
        // Clear any existing echo prevention timeout
        if (this.echoPreventionTimeout) {
            clearTimeout(this.echoPreventionTimeout);
            this.echoPreventionTimeout = null;
        }

        // Check if we're already restarting
        if (this.isRestarting) {
            console.log('🔄 Already restarting speech recognition, skipping...');
            return;
        }

        // Check if we've exceeded max restart attempts
        if (this.restartAttempts >= this.maxRestartAttempts) {
            console.error('❌ Max restart attempts reached, stopping speech recognition');
            this.showError('Speech recognition failed to start. Please refresh the page and try again.');
            return;
        }

        // iOS Safari specific checks
        if (this.isIOSSafari) {
            // Check if we're in a secure context
            if (!window.isSecureContext) {
                console.error('❌ iOS Safari requires HTTPS for speech recognition');
                this.showError('Speech recognition requires HTTPS on iOS Safari. Please use HTTPS to access this application.');
                return;
            }
        }

        // Check if enough time has passed since last audio playback
        const timeSinceLastAudio = Date.now() - this.lastAudioEndTime;
        const requiredDelay = this.isIOSSafari ? Math.max(this.audioPlaybackDelay, 1000) : this.audioPlaybackDelay;

        if (timeSinceLastAudio < requiredDelay) {
            console.log(`⏳ Waiting ${requiredDelay - timeSinceLastAudio}ms before starting speech recognition to prevent echo (iOS Safari: ${this.isIOSSafari})`);
            this.echoPreventionTimeout = setTimeout(() => {
                this.startListening();
            }, requiredDelay - timeSinceLastAudio);
        } else {
            this.startListening();
        }
    }

    // Echo detection removed - system prevents echo by stopping speech recognition during audio playback

    // Pause detection methods
    startPauseDetection() {
        if (!this.pauseDetectionEnabled) return;

        this.silenceStartTime = Date.now();
        this.isInPause = false;
        console.log('🔍 Starting pause detection...');
    }

    stopPauseDetection() {
        if (this.pauseDetectionTimeout) {
            clearTimeout(this.pauseDetectionTimeout);
            this.pauseDetectionTimeout = null;
        }
        this.isInPause = false;
        this.isInThinkingPause = false;
        this.pauseFeedbackLevel = 0;
        this.silenceStartTime = 0;
        this.removeStatusMessage();
        console.log('🔍 Stopping pause detection...');
    }

    updatePauseFeedback() {
        console.log('🔍 Updating pause feedback...');
        if (!this.isInPause) return;

        const pauseDuration = Date.now() - this.silenceStartTime;
        let statusMessage = '';
        let statusClass = '';
        let microphoneStatus = '';

        switch (this.pauseFeedbackLevel) {
            case 1:
                statusMessage = 'Listening...';
                statusClass = 'status-listening';
                microphoneStatus = 'listening';
                break;
            case 2:
                statusMessage = 'Still listening...';
                statusClass = 'status-listening';
                microphoneStatus = 'listening';
                break;
            case 3:
                // Calculate remaining time for final call
                const remainingTime = Math.max(0, Math.ceil((this.endOfSpeechThreshold - pauseDuration) / 1000));
                if (remainingTime > 0) {
                    statusMessage = `Take your time... (${remainingTime}s remaining)`;
                } else {
                    statusMessage = 'Final call...';
                }
                statusClass = 'status-thinking';
                microphoneStatus = 'thinking';
                break;
            default:
                statusMessage = 'Listening...';
                statusClass = 'status-listening';
                microphoneStatus = 'listening';
        }

        this.addStatusMessage(statusMessage, statusClass);
    }

    handleInterimResult(transcript, confidence = 0) {
        if (!this.pauseDetectionEnabled) return;

        const currentTime = Date.now();
        this.lastInterimResultTime = currentTime;
        this.interimResultsBuffer.push({
            transcript,
            confidence,
            timestamp: currentTime
        });

        // Keep only recent interim results (last 10 seconds)
        const tenSecondsAgo = currentTime - 10000;
        this.interimResultsBuffer = this.interimResultsBuffer.filter(
            result => result.timestamp > tenSecondsAgo
        );

        // Clear pause detection if we're getting new interim results
        if (this.isInPause) {
            console.log('🔍 Speech resumed, clearing pause detection');
            this.stopPauseDetection();
        }

        // Start speaking if not already
        if (!this.isSpeaking) {
            this.isSpeaking = true;
            this.speechStartTime = currentTime;
            console.log('🎤 Speech started');
        }
    }

    getFinalTranscriptFromBuffer() {
        if (this.interimResultsBuffer.length === 0) return '';

        // Get the most recent high-confidence result
        const recentResults = this.interimResultsBuffer
            .filter(result => result.confidence >= this.confidenceThreshold)
            .sort((a, b) => b.timestamp - a.timestamp);

        if (recentResults.length > 0) {
            return recentResults[0].transcript;
        }

        // Fallback to the most recent result regardless of confidence
        const mostRecent = this.interimResultsBuffer
            .sort((a, b) => b.timestamp - a.timestamp)[0];

        return mostRecent ? mostRecent.transcript : '';
    }

    // System readiness management methods
    startReadinessDelay() {
        console.log('⏳ Starting system readiness delay...');
        this.isSystemReady = false;
        this.bufferedUserInputs = [];

        // Only show "Getting ready..." on first startup
        if (this.isFirstStartup) {
            this.addStatusMessage('Getting ready...');
        }

        // Clear any existing readiness timeout
        if (this.readinessTimeout) {
            clearTimeout(this.readinessTimeout);
        }

        // Set readiness timeout
        this.readinessTimeout = setTimeout(() => {
            this.setSystemReady();
        }, this.readinessDelay);
    }

    setSystemReady() {
        console.log('✅ System is now ready to process user input');
        this.isSystemReady = true;
        this.isFirstStartup = false; // Mark first startup as complete

        // Update status to show we're listening
        this.addStatusMessage('Listening...');

        // Process any buffered user inputs
        if (this.bufferedUserInputs.length > 0) {
            console.log(`🔄 Processing ${this.bufferedUserInputs.length} buffered user inputs:`, this.bufferedUserInputs);
            // Process the most recent input (last in array)
            const mostRecentInput = this.bufferedUserInputs[this.bufferedUserInputs.length - 1];
            this.processUserInput(mostRecentInput);
            this.bufferedUserInputs = [];
        }
    }

    processUserInput(userResponse) {
        console.log('🎤 Processing user input:', userResponse);

        this.userLatestResponse = userResponse;
        this.conversationHistory.push({
            speaker: 'user',
            text: userResponse
        });

        // Check if we need to trigger conversation summary
        this.checkAndTriggerConversationSummary();

        if (this.currentIntentResponse && this.currentIntentResponse.isCompleted) {
            this.moveToNextIntent();
        } else {
            this.processCurrentIntent();
        }
    }

    // Configuration method for pause detection
    configurePauseDetection(options = {}) {
        const {
            enabled = true,
            pauseThreshold = 1500,
            endOfSpeechThreshold = 3000,
            thinkingPauseThreshold = 4000,
            interimPauseThreshold = 800,
            confidenceThreshold = 0.7,
            minSpeechDuration = 500
        } = options;

        this.pauseDetectionEnabled = enabled;
        this.pauseThreshold = pauseThreshold;
        this.endOfSpeechThreshold = endOfSpeechThreshold;
        this.thinkingPauseThreshold = thinkingPauseThreshold;
        this.interimPauseThreshold = interimPauseThreshold;
        this.confidenceThreshold = confidenceThreshold;
        this.minSpeechDuration = minSpeechDuration;

        console.log('⚙️ Pause detection configured:', {
            enabled: this.pauseDetectionEnabled,
            pauseThreshold: this.pauseThreshold,
            endOfSpeechThreshold: this.endOfSpeechThreshold,
            thinkingPauseThreshold: this.thinkingPauseThreshold,
            interimPauseThreshold: this.interimPauseThreshold,
            confidenceThreshold: this.confidenceThreshold,
            minSpeechDuration: this.minSpeechDuration
        });
    }

    stopListening() {
        if (this.speechRecognition && this.isListening) {
            try {
                console.log('🔇 Stopping speech recognition...');
                this.speechRecognition.stop();
            } catch (error) {
                console.error('❌ Error stopping speech recognition:', error);
            }
        }

        // Clear any pending echo prevention timeout
        if (this.echoPreventionTimeout) {
            clearTimeout(this.echoPreventionTimeout);
            this.echoPreventionTimeout = null;
        }

        // Clear readiness timeout
        if (this.readinessTimeout) {
            clearTimeout(this.readinessTimeout);
            this.readinessTimeout = null;
        }

        // Clear speech accumulation timeout
        if (this.speechAccumulationTimeout) {
            clearTimeout(this.speechAccumulationTimeout);
            this.speechAccumulationTimeout = null;
        }

        // Reset system readiness
        this.isSystemReady = false;
        this.bufferedUserInputs = [];

        // Reset restart state
        this.isRestarting = false;
        this.restartAttempts = 0;

        // Reset speech accumulation state        
        this.accumulatedSpeech = '';

    }

    resetSpeechRecognition() {
        console.log('🔄 Resetting speech recognition...');

        // Stop current recognition
        this.stopListening();

        // Reset all state
        this.isRestarting = false;
        this.restartAttempts = 0;
        this.isListening = false;
        this.consecutiveAbortedErrors = 0;

        // Reset system readiness
        this.isSystemReady = false;
        this.bufferedUserInputs = [];

        // Reset speech accumulation state        
        this.accumulatedSpeech = '';
        if (this.speechAccumulationTimeout) {
            clearTimeout(this.speechAccumulationTimeout);
            this.speechAccumulationTimeout = null;
        }

        // Reinitialize speech recognition
        this.initializeSpeechRecognition();

        console.log('✅ Speech recognition reset complete');
    }



    endSession() {
        // Comprehensive audio cleanup
        this.cleanupAllAudio();

        // Clear any pending timeouts
        if (this.echoPreventionTimeout) {
            clearTimeout(this.echoPreventionTimeout);
            this.echoPreventionTimeout = null;
        }

        if (this.readinessTimeout) {
            clearTimeout(this.readinessTimeout);
            this.readinessTimeout = null;
        }

        // Clear speech accumulation timeout
        if (this.speechAccumulationTimeout) {
            clearTimeout(this.speechAccumulationTimeout);
            this.speechAccumulationTimeout = null;
        }

        // Reset system readiness
        this.isSystemReady = false;
        this.bufferedUserInputs = [];
        this.isFirstStartup = true; // Reset for new session

        // Reset speech accumulation state        
        this.accumulatedSpeech = '';

        // Stop pause detection
        this.stopPauseDetection();
        this.isSpeaking = false;

        // Clean up microphone stream
        if (this.microphoneStream) {
            this.microphoneStream.getTracks().forEach(track => track.stop());
            this.microphoneStream = null;
        }

        // Close WebSocket connection
        if (this.websocket) {
            this.websocket.close();
            this.websocket = null;
        }

        // Reset state
        this.sessionId = null;
        this.userId = null;
        this.userEmail = null;
        this.lastAudioEndTime = 0;

        // Show welcome screen
        this.elements.voiceInterface.style.display = 'none';
        this.elements.welcomeScreen.style.display = 'flex';

        this.updateConnectionStatus('disconnected', 'Disconnected');

        this.addMessage('Session ended', 'ai');

        // Disable End Session button after session ends
        if (this.elements && this.elements.stopListeningBtn) {
            this.elements.stopListeningBtn.disabled = true;
        }
    }

    // Audio cleanup helpers
    cleanupAllAudio() {
        console.log('🔇 Cleaning up all audio...');

        // Stop currently playing audio
        this.stopCurrentAudio();

        // Clear audio queue
        this.clearAudioQueue();

        // Stop speech recognition
        this.stopListening();

        // Clear any pending timeouts
        if (this.echoPreventionTimeout) {
            clearTimeout(this.echoPreventionTimeout);
            this.echoPreventionTimeout = null;
        }

        if (this.readinessTimeout) {
            clearTimeout(this.readinessTimeout);
            this.readinessTimeout = null;
        }

        // Clear speech accumulation timeout
        if (this.speechAccumulationTimeout) {
            clearTimeout(this.speechAccumulationTimeout);
            this.speechAccumulationTimeout = null;
        }

        // Reset system readiness
        this.isSystemReady = false;
        this.bufferedUserInputs = [];
        this.isFirstStartup = true; // Reset for new session

        // Reset speech accumulation state        
        this.accumulatedSpeech = '';

        // Stop pause detection
        this.stopPauseDetection();
        this.isSpeaking = false;

        console.log('✅ All audio cleanup completed');
    }

    stopCurrentAudio() {
        if (this.currentAudioElement) {
            try {
                console.log('🔇 Stopping currently playing audio...');
                this.currentAudioElement.pause();
                this.currentAudioElement.currentTime = 0;
                this.currentAudioElement.src = '';
                this.currentAudioElement = null;
                this.isPlayingAudio = false;
            } catch (error) {
                console.error('❌ Error stopping current audio:', error);
            }
        }
    }

    clearAudioQueue() {
        console.log('🗑️ Clearing audio queue...');
        this.audioQueue = [];
        this.isPlayingAudio = false;
    }



    updateConnectionStatus(status, text) {
        this.elements.connectionIndicator.className = `status-indicator ${status}`;
        this.elements.connectionText.textContent = text;
    }




    addMessage(content, type = 'ai') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;

        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';

        const icon = document.createElement('i');
        icon.className = type === 'user' ? 'fas fa-user' : 'fas fa-robot';
        messageContent.appendChild(icon);

        const messageText = document.createElement('div');
        messageText.className = 'message-text';
        messageText.textContent = content;
        messageContent.appendChild(messageText);

        const messageTime = document.createElement('div');
        messageTime.className = 'message-time';
        messageTime.textContent = new Date().toLocaleTimeString();

        messageDiv.appendChild(messageContent);
        messageDiv.appendChild(messageTime);

        this.elements.conversation.appendChild(messageDiv);

        // Auto-scroll to bottom with smooth animation
        this.scrollToBottom();
    }

    scrollToBottom() {
        const conversationContainer = this.elements.conversation.parentElement;
        conversationContainer.scrollTo({
            top: conversationContainer.scrollHeight,
            behavior: 'smooth'
        });
    }

    addStatusMessage(status, statusClass = '') {
        // Remove any existing status message first
        this.removeStatusMessage();

        const statusDiv = document.createElement('div');
        statusDiv.className = `message ai status-message ${statusClass}`;
        statusDiv.id = 'statusMessage';

        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';

        const icon = document.createElement('i');
        icon.className = 'fas fa-info-circle';
        messageContent.appendChild(icon);

        const messageText = document.createElement('div');
        messageText.className = 'message-text';
        messageText.textContent = status;
        messageContent.appendChild(messageText);

        statusDiv.appendChild(messageContent);

        this.elements.conversation.appendChild(statusDiv);
        this.scrollToBottom();
    }

    removeStatusMessage() {
        const statusMessage = document.getElementById('statusMessage');
        if (statusMessage) {
            statusMessage.remove();
        }
    }



    showError(message) {
        this.elements.errorText.textContent = message;
        this.elements.errorContainer.style.display = 'block';

        // Auto-hide after 5 seconds
        setTimeout(() => {
            this.hideError();
        }, 5000);
    }

    hideError() {
        this.elements.errorContainer.style.display = 'none';
    }

    processAccumulatedSpeech() {
        console.log('🎤 Processing accumulated speech isSpeaking:', this.isSpeaking, ' accumulatedSpeech:', this.accumulatedSpeech);

        if (this.isSpeaking) return;

        const finalSpeech = this.accumulatedSpeech.trim();
        console.log('🎤 Processing accumulated speech:', finalSpeech);

        // Reset accumulation state        
        this.accumulatedSpeech = '';
        this.speechAccumulationTimeout = null;

        // Stop pause detection since we have final results
        this.stopPauseDetection();
        this.isSpeaking = false;
        this.addStatusMessage('Thinking...', 'status-thinking');

        /*
        // Check if system is ready to process user input
        if (!this.isSystemReady) {
            console.log('⏳ System not ready yet, buffering user input:', finalSpeech);
            this.bufferedUserInputs.push(finalSpeech);
            return;
        }
            */


        // Process the accumulated user input
        this.processUserInput(finalSpeech);
    }
}

// Initialize the app when the page loads
let agentApp;
document.addEventListener('DOMContentLoaded', () => {
    agentApp = new AgentApp();
    // Make app globally accessible for debugging
    window.agentApp = agentApp;
}); 