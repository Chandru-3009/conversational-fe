/**
 * Web Speech API Service
 * Provides browser-based speech-to-text with immediate transcription display
 */

class WebSpeechService {
    constructor(options = {}) {
        // Configuration
        this.language = options.language || 'en-US';
        this.continuous = options.continuous !== false; // Default to true
        this.interimResults = options.interimResults !== false; // Default to true
        this.maxAlternatives = options.maxAlternatives || 5; // Increased from 1 to 5 for better accuracy
        this.confidenceThreshold = options.confidenceThreshold || 0.7; // Minimum confidence score
        this.silenceThreshold = options.silenceThreshold || 3000; // 🔥 FIX: Increased to 3s for better user experience
        
        // State management
        this.recognition = null;
        this.isListening = false;
        this.isSupported = false;
        this.isInitialized = false;
        this.abortedCount = 0; // Track aborted errors for retry logic
        this.noSpeechCount = 0; // 🔥 FIX: Track consecutive no-speech errors
        this.microphoneAvailable = null; // Track microphone availability
        this.lastSpeechTimestamp = 0; // Track when speech was last detected
        this.silenceTimer = null; // Timer for silence detection
        this.isSpeaking = false; // Track if user is currently speaking
        this.finalTranscriptPending = false; // Track if we're waiting to finalize
        this.currentInterimTranscript = ''; // Current interim transcript
        this.isPreparedForFastStart = false; // Track if we're prepared for fast start
        this.preInitialized = false; // Track if recognition is pre-initialized
        
        // 🔥 FIX: Add flag to track if we already processed a final result
        this.finalResultProcessed = false;
        
        // Callbacks
        this.onStart = options.onStart || (() => {});
        this.onEnd = options.onEnd || (() => {});
        this.onResult = options.onResult || (() => {});
        this.onInterimResult = options.onInterimResult || (() => {});
        this.onError = options.onError || ((error) => console.error('Web Speech Error:', error));
        this.onFinalResult = options.onFinalResult || (() => {});
        this.onAlternatives = options.onAlternatives || (() => {}); // New callback for alternatives
        this.onLowConfidence = options.onLowConfidence || (() => {}); // New callback for low confidence results
        this.onSilenceDetected = options.onSilenceDetected || (() => {}); // New callback for silence detection
        
        // Check browser support
        this.checkSupport();
    }
    
    checkSupport() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.isSupported = !!SpeechRecognition;
        
        if (!this.isSupported) {
            console.warn('Web Speech API not supported in this browser');
            this.onError(new Error('Web Speech API not supported in this browser'));
        } else {
            console.log('✅ Web Speech API supported');
        }
    }
    
    // Check if microphone is available and has permission
    async checkMicrophoneAvailability() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            console.warn('MediaDevices API not supported in this browser');
            this.microphoneAvailable = false;
            return false;
        }

        try {
            // Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // If we got here, microphone is available and permission granted
            console.log('✅ Microphone access granted');
            
            // Clean up the stream
            stream.getTracks().forEach(track => track.stop());
            
            this.microphoneAvailable = true;
            return true;
        } catch (error) {
            console.error('❌ Microphone access error:', error);
            
            // Determine specific error
            if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
                console.warn('Microphone permission denied by user');
            } else if (error.name === 'NotFoundError') {
                console.warn('No microphone device found');
            } else {
                console.warn('Microphone error:', error.name);
            }
            
            this.microphoneAvailable = false;
            this.onError(error);
            return false;
        }
    }
    
    async initialize() {
        if (!this.isSupported) {
            throw new Error('Web Speech API not supported');
        }
        
        if (this.isInitialized) {
            console.log('Web Speech API already initialized');
            return true;
        }
        
        // Check microphone availability first
        if (this.microphoneAvailable === null) {
            this.microphoneAvailable = await this.checkMicrophoneAvailability();
            if (!this.microphoneAvailable) {
                throw new Error('Microphone not available or permission denied');
            }
        }
        
        try {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            
            // Configure recognition
            this.recognition.continuous = this.continuous;
            this.recognition.interimResults = this.interimResults;
            this.recognition.lang = this.language;
            this.recognition.maxAlternatives = this.maxAlternatives;
            
            // Set up event handlers
            this.setupEventHandlers();
            
            this.isInitialized = true;
            console.log('✅ Web Speech API initialized successfully');
            return true;
            
        } catch (error) {
            console.error('❌ Failed to initialize Web Speech API:', error);
            this.onError(error);
            return false;
        }
    }
    
    setupEventHandlers() {
        if (!this.recognition) return;
        
        this.recognition.onstart = () => {
            console.log('🗣️ Web Speech API started listening');
            this.isListening = true;
            this.abortedCount = 0; // Reset aborted count on successful start
            this.noSpeechCount = 0; // 🔥 FIX: Reset no-speech count on successful start
            this.lastSpeechTimestamp = Date.now(); // Initialize last speech timestamp
            this.isSpeaking = false; // Reset speaking state
            this.finalTranscriptPending = false; // Reset pending state
            this.currentInterimTranscript = ''; // Reset interim transcript
            this.finalResultProcessed = false; // 🔥 FIX: Reset final result flag
            this.onStart();
        };
        
        this.recognition.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';
            let bestAlternative = null;
            let allAlternatives = [];
            let hasSpeech = false;
            
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                
                if (result.isFinal) {
                    // Process all alternatives for final results
                    const alternatives = [];
                    for (let j = 0; j < result.length; j++) {
                        const alternative = result[j];
                        alternatives.push({
                            transcript: alternative.transcript,
                            confidence: alternative.confidence || 0
                        });
                    }
                    
                    // Sort alternatives by confidence
                    alternatives.sort((a, b) => b.confidence - a.confidence);
                    allAlternatives = alternatives;
                    
                    // Get the best alternative
                    bestAlternative = alternatives[0];
                    finalTranscript += bestAlternative.transcript;
                    
                    // Update speech detection state
                    this.lastSpeechTimestamp = Date.now();
                    this.isSpeaking = true;
                    hasSpeech = true;
                    
                    // Check if confidence is low
                    if (bestAlternative.confidence < this.confidenceThreshold) {
                        console.warn(`🗣️ Low confidence transcription (${bestAlternative.confidence.toFixed(2)}):`, bestAlternative.transcript);
                        this.onLowConfidence(bestAlternative, alternatives);
                    }
                    
                    // Send alternatives to callback
                    this.onAlternatives(alternatives);
                } else {
                    // For interim results, just use the first alternative
                    interimTranscript += result[0].transcript;
                    
                    // Update speech detection state - user is speaking
                    this.lastSpeechTimestamp = Date.now();
                    this.isSpeaking = true;
                    hasSpeech = true;
                    
                    // Store current interim transcript
                    this.currentInterimTranscript = interimTranscript;
                }
            }
            
            // If speech detected, reset counters (but no aggressive silence detection)
            if (hasSpeech) {
                // 🔥 FIX: Disable aggressive silence detection - let browser handle timing
                // this.resetSilenceDetection();
                this.noSpeechCount = 0; // 🔥 FIX: Reset no-speech count when speech is detected
                this.lastSpeechTimestamp = Date.now(); // Update last speech timestamp
            }
            
            // Handle interim results for real-time display
            if (interimTranscript) {
                this.onInterimResult(interimTranscript);
            }
            
            // Handle final results
            if (finalTranscript) {                
                console.log('🗣️ Final transcript:', finalTranscript);
                console.log('🗣️ Best confidence:', bestAlternative?.confidence || 'N/A');
                
                // 🔥 FIX: Mark that we've processed a final result
                this.finalResultProcessed = true;
                
                // Send the best result
                this.onResult(finalTranscript);
                this.onFinalResult(finalTranscript, bestAlternative, allAlternatives);
                
                // 🔥 FIX: Disable aggressive silence detection - let browser handle timing
                // this.resetSilenceDetection();
                this.finalTranscriptPending = false;
            }
        };
        
        this.recognition.onerror = (event) => {
            // console.error('🗣️ Web Speech API error:', event.error);
            this.isListening = false;
            
            let errorMessage = 'Speech recognition error';
            
            switch (event.error) {
                case 'no-speech':
                    errorMessage = 'No speech detected. Please try speaking again.';
                    // 🔥 FIX: More conservative auto-restart for no-speech errors
                    // Only restart if we should auto-restart and we're not already in a rapid restart loop
                    if (this.shouldAutoRestart && !this.isListening) {
                        this.noSpeechCount = (this.noSpeechCount || 0) + 1;
                        
                        // Prevent endless restart loops - max 3 consecutive no-speech restarts
                        if (this.noSpeechCount <= 3) {
                            console.log(`🔇 No speech detected (attempt ${this.noSpeechCount}/3), will retry...`);
                            setTimeout(() => {
                                if (this.shouldAutoRestart && !this.isListening) {
                                    this.start();
                                }
                            }, 1000 * this.noSpeechCount); // Exponential backoff
                        } else {
                            console.log('🔇 Too many consecutive no-speech errors, stopping auto-restart');
                            this.shouldAutoRestart = false;
                            errorMessage = 'No speech detected repeatedly. Please check your microphone and try again.';
                        }
                    }
                    break;
                case 'audio-capture':
                    errorMessage = 'No microphone found. Please connect a microphone.';
                    break;
                case 'not-allowed':
                    errorMessage = 'Microphone access denied. Please allow microphone access.';
                    break;
                case 'network':
                    errorMessage = 'Network error. Please check your connection.';
                    break;
                case 'service-not-allowed':
                    errorMessage = 'Speech recognition service not allowed.';
                    break;
                case 'bad-grammar':
                    errorMessage = 'Speech recognition grammar error.';
                    break;
                case 'language-not-supported':
                    errorMessage = 'Language not supported.';
                    break;
                case 'aborted':
                    this.abortedCount++;
                    errorMessage = 'Speech recognition was aborted.';
                    
                    // Implement exponential backoff for retry
                    if (this.shouldAutoRestart && this.abortedCount < 5) {
                        const backoffTime = Math.min(1000 * Math.pow(2, this.abortedCount - 1), 10000);
                        console.log(`🔄 Restarting after aborted error (attempt ${this.abortedCount}) in ${backoffTime}ms`);
                        setTimeout(() => {
                            if (this.shouldAutoRestart && !this.isListening) {
                                this.start();
                            }
                        }, backoffTime);
                    } else if (this.abortedCount >= 5) {
                        errorMessage = 'Speech recognition repeatedly aborted. Please try again later.';
                        this.shouldAutoRestart = false;
                    }
                    break;
                default:
                    // Handle InvalidStateError specifically
                    if (event.error === 'InvalidStateError' || event.error.includes('InvalidStateError')) {
                        errorMessage = 'Speech recognition is already active. Please wait a moment and try again.';
                        // Reset the listening state to prevent further conflicts
                        this.isListening = false;
                        this.shouldAutoRestart = false;
                    } else {
                        errorMessage = `Speech recognition error: ${event.error}`;
                    }
            }
            
            this.onError(new Error(errorMessage));
        };
        
        this.recognition.onend = () => {
            console.log('🗣️ Web Speech API stopped listening');
            
            // Clear any silence detection timer
            if (this.silenceTimer) {
                clearTimeout(this.silenceTimer);
                this.silenceTimer = null;
            }
            
            // 🔥 FIX: Only finalize pending transcripts if we haven't already processed a final result
            if (this.finalTranscriptPending && this.currentInterimTranscript && !this.finalResultProcessed) {
                console.log('🗣️ Finalizing pending transcript:', this.currentInterimTranscript);
                this.onFinalResult(this.currentInterimTranscript, 
                    { transcript: this.currentInterimTranscript, confidence: 0.5 }, 
                    [{ transcript: this.currentInterimTranscript, confidence: 0.5 }]);
                this.currentInterimTranscript = '';
                this.finalTranscriptPending = false;
            } else if (this.finalResultProcessed) {
                console.log('🗣️ Speech ended but final result already processed, skipping pending finalization');
            }
            
            this.isListening = false;
            this.onEnd();
            
            // Auto-restart if we should still be listening
            if (this.shouldAutoRestart) {
                setTimeout(() => {
                    if (this.shouldAutoRestart && !this.isListening) {
                        console.log('🔄 Auto-restarting Web Speech API');
                        this.start();
                    }
                }, 1500); // 🔥 IMPROVED: Longer delay to prevent excessive restarts
            }
        };
        
        this.recognition.onspeechstart = () => {
            console.log('🗣️ Speech started');
            this.isSpeaking = true;
            this.lastSpeechTimestamp = Date.now();
            
            // 🔥 FIX: Disable aggressive silence detection - let browser handle timing
            // this.resetSilenceDetection();
        };
        
        this.recognition.onspeechend = () => {
            console.log('🗣️ Speech ended');
            this.isSpeaking = false;
            
          
        };
        
        this.recognition.onaudiostart = () => {
            console.log('🎤 Audio capture started');
        };
        
        this.recognition.onaudioend = () => {
            console.log('🎤 Audio capture ended');
        };
        
        this.recognition.onnomatch = () => {
            console.log('🗣️ No match found for speech');
        };
    }
    
    // New method for silence detection
    startSilenceDetection() {
        // Clear any existing timer
        if (this.silenceTimer) {
            clearTimeout(this.silenceTimer);
        }
        
        // Set a new timer
        this.silenceTimer = setTimeout(() => {
            const silenceDuration = Date.now() - this.lastSpeechTimestamp;
            
            // If silence has exceeded threshold, finalize the transcript
            if (silenceDuration >= this.silenceThreshold) {
                console.log(`🔇 Silence detected for ${silenceDuration}ms, finalizing transcript`);
                
                // Trigger silence detected callback
                this.onSilenceDetected();
                
                // 🔥 FIX: Only finalize interim results if we haven't already processed a final result
                if (this.currentInterimTranscript && this.currentInterimTranscript.trim().length > 0 && !this.finalResultProcessed) {
                    console.log('🗣️ Finalizing interim transcript due to silence:', this.currentInterimTranscript);
                    this.finalTranscriptPending = true;
                    
                    // Stop and restart recognition to force finalization
                    if (this.isListening) {
                        try {
                            this.recognition.stop();
                        } catch (error) {
                            console.error('Error stopping recognition for finalization:', error);
                        }
                    }
                } else if (this.finalResultProcessed) {
                    console.log('🔇 Silence detected but final result already processed, skipping finalization');
                }
            } else {
                // Not enough silence yet, check again later
                this.startSilenceDetection();
            }
        }, Math.max(100, this.silenceThreshold - (Date.now() - this.lastSpeechTimestamp)));
    }
    
    // Reset silence detection timer
    resetSilenceDetection() {
        if (this.silenceTimer) {
            clearTimeout(this.silenceTimer);
            this.silenceTimer = null;
        }
        
        this.lastSpeechTimestamp = Date.now();
        
        // Start a new silence detection timer
        this.startSilenceDetection();
    }
    
    async start() {
        if (!this.isInitialized) {
            console.warn('Web Speech API not initialized. Call initialize() first.');
            return false;
        }
        
        if (this.isListening) {
            return true;
        }
        
        // Check microphone availability before starting
        if (this.microphoneAvailable === null || this.microphoneAvailable === false) {
            try {
                const available = await this.checkMicrophoneAvailability();
                if (!available) {
                    console.error('❌ Cannot start Web Speech API: Microphone not available');
                    this.onError(new Error('Microphone not available or permission denied'));
                    return false;
                }
            } catch (error) {
                console.error('❌ Microphone check failed:', error);
                this.onError(error);
                return false;
            }
        }
        
        try {
            console.log('🗣️ Starting Web Speech API...');
            this.shouldAutoRestart = true;
            this.noSpeechCount = 0; // 🔥 FIX: Reset no-speech count on manual start
            this.lastSpeechTimestamp = Date.now(); // Initialize last speech timestamp
            this.isSpeaking = false; // Reset speaking state
            this.finalTranscriptPending = false; // Reset pending state
            this.currentInterimTranscript = ''; // Reset interim transcript
            this.recognition.start();
            return true;
        } catch (error) {
            console.error('❌ Error starting Web Speech API:', error);
            
            // Handle InvalidStateError specifically
            if (error.name === 'InvalidStateError' || error.message.includes('InvalidStateError')) {
                // Reset state flags to prevent further conflicts
                this.isListening = false;
                this.shouldAutoRestart = false;
                this.onError(new Error('Speech recognition is already active. Please wait a moment and try again.'));
            } else {
                this.onError(error);
            }
            
            return false;
        }
    }
    
    stop() {
        if (!this.isListening) {
            return;
        }
        
        try {
            console.log('🛑 Stopping Web Speech API...');
            this.shouldAutoRestart = false;
            
            // Clear any silence detection timer
            if (this.silenceTimer) {
                clearTimeout(this.silenceTimer);
                this.silenceTimer = null;
            }
            
            this.recognition.stop();
        } catch (error) {
            console.error('❌ Error stopping Web Speech API:', error);
        }
    }
    
    pause() {
        if (!this.isListening) {
            return;
        }
        
        try {
            this.shouldAutoRestart = false;
            
            // Clear any silence detection timer
            if (this.silenceTimer) {
                clearTimeout(this.silenceTimer);
                this.silenceTimer = null;
            }
            
            this.recognition.stop();
        } catch (error) {
            console.error('❌ Error pausing Web Speech API:', error);
        }
    }
    
    resume() {
        if (this.isPaused && this.recognition) {
            console.log('🗣️ Resuming Web Speech API...');
            this.isPaused = false;
            
            // Simple delay to avoid race conditions
            setTimeout(() => {
                if (!this.isListening) {
                    this.start();
                }
            }, 100);
            return true;
        }
        return false;
    }

    // Add new method to reset recognition without full stop/start cycle
    resetRecognition() {
        if (!this.recognition) {
            console.log('🗣️ Cannot reset recognition - not initialized');
            return false;
        }

        try {
            console.log('🗣️ Resetting recognition state');
            // Abort current recognition but don't fully stop
            this.recognition.abort();
            
            // Short delay then restart if conditions are good
            setTimeout(() => {
                if (!this.isListening && !this.isPaused) {
                    console.log('🗣️ Restarting recognition after reset');
                    this.start();
                }
            }, 300);
            
            return true;
        } catch (error) {
            console.error('❌ Error resetting recognition:', error);
            return false;
        }
    }

    setLanguage(language) {
        if (this.recognition) {
            this.recognition.lang = language;
            this.language = language;
            console.log(`🗣️ Language updated to: ${language}`);
        }
    }
    
    // Check if currently listening
    getListeningState() {
        return this.isListening;
    }
    
    // Check the actual SpeechRecognition state (more reliable)
    getRecognitionState() {
        if (!this.recognition) {
            return 'not_initialized';
        }
        
        // Try to access the internal state if available
        try {
            // Some browsers expose the state property
            if (this.recognition.state !== undefined) {
                return this.recognition.state;
            }
        } catch (error) {
            // State property might not be accessible
        }
        
        // Fallback to our tracked state
        return this.isListening ? 'listening' : 'stopped';
    }
    
    // Check if supported
    isSupported() {
        return this.isSupported;
    }
    
    /**
     * Prepare the speech recognition system for an immediate start
     * This pre-initializes resources to eliminate warm-up lag
     */
    prepareForFastStart() {
        if (!this.isInitialized || this.isListening) {
            return false;
        }
        
        try {
            console.log('🎤 Preparing speech recognition for fast start');
            
            // Create a new recognition instance if needed
            if (!this.recognition) {
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                this.recognition = new SpeechRecognition();
                this.setupEventHandlers();
            }
            
            // Pre-request microphone permission to warm up the audio system
            navigator.mediaDevices.getUserMedia({ audio: true })
                .then(stream => {
                    console.log('🎤 Microphone pre-warmed for fast start');
                    // Store the stream for quick access
                    this.preWarmStream = stream;
                    this.preInitialized = true;
                    
                    // Don't actually stop the tracks - keep them warm
                    // We'll use them when fastResume is called
                })
                .catch(error => {
                    console.error('❌ Failed to pre-warm microphone:', error);
                });
                
            this.isPreparedForFastStart = true;
            return true;
        } catch (error) {
            console.error('❌ Error preparing for fast start:', error);
            return false;
        }
    }
    
    /**
     * Resume speech recognition with zero lag
     * Uses pre-initialized resources for immediate activation
     */
    fastResume() {
        if (!this.isInitialized) {
            console.warn('Web Speech API not initialized. Call initialize() first.');
            return this.start(); // Fall back to regular start
        }
        
        // 🔥 IMPROVED: Check recognition state more thoroughly
        if (this.isListening || (this.recognition && this.recognition.state === 'started')) {
            console.log('🎤 Already listening, no need to resume');
            return true;
        }
        
        try {
            console.log('🎤 Fast-resuming speech recognition with zero lag');
            
            // Use the pre-warmed resources if available
            if (this.preInitialized && this.preWarmStream) {
                console.log('🎤 Using pre-warmed microphone');
                // The microphone is already active, just start recognition
            } else {
                // Fall back to pre-warming now
                this.prepareForFastStart();
            }
            
            // Start recognition immediately
            this.shouldAutoRestart = true;
            this.lastSpeechTimestamp = Date.now();
            this.isSpeaking = false;
            this.finalTranscriptPending = false;
            this.currentInterimTranscript = '';
            
            // Use a try-catch to handle any potential errors
            try {
                this.recognition.start();
                console.log('🎤 Recognition started with zero lag');
                return true;
            } catch (error) {
                console.error('❌ Error in fast resume:', error);
                
                // 🔥 IMPROVED: Only restart if the error is about already started
                if (error.message && error.message.includes('already started')) {
                    console.log('🎤 Recognition already started - continuing');
                    return true;
                }
                
                // If we get an error, try a regular start after a minimal delay
                setTimeout(() => {
                    console.log('🎤 Falling back to regular start');
                    this.start();
                }, 50);
                
                return false;
            }
        } catch (error) {
            console.error('❌ Error in fastResume:', error);
            
            // Fall back to regular start
            return this.start();
        }
    }
    
    // New method to update confidence threshold
    setConfidenceThreshold(threshold) {
        this.confidenceThreshold = threshold;
        console.log(`🗣️ Confidence threshold updated to: ${threshold}`);
    }
    
    // New method to update silence threshold
    setSilenceThreshold(threshold) {
        this.silenceThreshold = threshold;
        console.log(`🗣️ Silence threshold updated to: ${threshold}ms`);
    }
    
    // Explicitly request microphone permissions
    async requestMicrophonePermission() {
        try {
            console.log('🎤 Requesting microphone permission...');
            const available = await this.checkMicrophoneAvailability();
            
            if (available) {
                console.log('✅ Microphone permission granted');
                return true;
            } else {
                console.warn('❌ Microphone permission denied or device not available');
                return false;
            }
        } catch (error) {
            console.error('❌ Error requesting microphone permission:', error);
            this.onError(error);
            return false;
        }
    }
    
    // New method to get current settings
    getSettings() {
        return {
            language: this.language,
            continuous: this.continuous,
            interimResults: this.interimResults,
            maxAlternatives: this.maxAlternatives,
            confidenceThreshold: this.confidenceThreshold,
            silenceThreshold: this.silenceThreshold,
            microphoneAvailable: this.microphoneAvailable
        };
    }
    
    // Cleanup
    cleanup() {
        if (this.isListening) {
            this.stop();
        }
        
        // Clear silence detection timer
        if (this.silenceTimer) {
            clearTimeout(this.silenceTimer);
            this.silenceTimer = null;
        }
        
        // Clean up pre-warmed resources
        if (this.preWarmStream) {
            this.preWarmStream.getTracks().forEach(track => track.stop());
            this.preWarmStream = null;
        }
        
        this.recognition = null;
        this.isInitialized = false;
        this.isListening = false;
        this.shouldAutoRestart = false;
        this.abortedCount = 0;
        this.noSpeechCount = 0; // 🔥 FIX: Reset no-speech count
        this.isSpeaking = false;
        this.finalTranscriptPending = false;
        this.currentInterimTranscript = '';
        this.isPreparedForFastStart = false;
        this.preInitialized = false;
        
        console.log('🗣️ Web Speech API cleaned up');
    }
}

export default WebSpeechService; 