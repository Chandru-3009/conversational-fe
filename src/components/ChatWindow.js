import React, { useEffect, useRef, useState } from 'react';
import { Bot, User, Mic, MicOff, Phone, Image as ImageIcon, X } from 'lucide-react';
import WebSocketSessionService from '../services/WebSocketSessionService';

// Wave Animation Component
const WaveAnimation = ({ isActive, colors = "from-cyan-400 to-blue-500" }) => {
  if (!isActive) return null;
  
  return (
    <div className="flex items-center justify-center gap-0.5 w-4 h-4">
      <div className={`w-0.5 h-1 bg-gradient-to-t ${colors} rounded-full animate-wave-1`}></div>
      <div className={`w-0.5 h-2 bg-gradient-to-t ${colors} rounded-full animate-wave-2`}></div>
      <div className={`w-0.5 h-1.5 bg-gradient-to-t ${colors} rounded-full animate-wave-3`}></div>
      <div className={`w-0.5 h-3 bg-gradient-to-t ${colors} rounded-full animate-wave-4`}></div>
      <div className={`w-0.5 h-1 bg-gradient-to-t ${colors} rounded-full animate-wave-5`}></div>
    </div>
  );
};

// Listening Indicator Component
const ListeningIndicator = ({ side }) => (
  <div className={`flex ${side === 'user' ? 'justify-end' : 'justify-start'} w-full animate-fade-in`}>
    <div className="glass-card px-3 py-2 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/80 shadow-md mt-2 mb-1">
      <svg className="w-4 h-4 text-blue-400 animate-pulse" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4l3 3" />
      </svg>
      <span className="text-xs font-medium text-blue-600 animate-pulse">Listening...</span>
    </div>
  </div>
);

// Glowing Effect Component
const GlowingEffect = ({ glowColor = "rgba(34, 197, 94, 0.8)", className = "" }) => (
  <div 
    className={`absolute inset-0 rounded-lg ${className}`}
    style={{
      boxShadow: `0 0 80px ${glowColor}`,
      border: `3px solid ${glowColor}`,
      opacity: 0.3
    }}
  />
);

// Image Uploader Component
const ImageUploader = ({ onUpload, onCancel }) => {
  const [selectedImages, setSelectedImages] = useState([]);
  const fileInputRef = useRef(null);

  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files);
    
    // Convert files to base64 for preview and storage
    Promise.all(files.map(file => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve({
          name: file.name,
          type: file.type,
          size: file.size,
          data: e.target.result,
          preview: e.target.result
        });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    })).then(images => {
      setSelectedImages(prev => [...prev, ...images]);
    });
  };

  const handleRemoveImage = (index) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpload = () => {
    if (selectedImages.length > 0) {
      onUpload(selectedImages);
      setSelectedImages([]);
      // The uploader will be hidden by the parent component
    }
  };

  return (
    <div className="glass-card p-4 border-2 border-blue-300 bg-blue-50/50 animate-in slide-in-from-bottom duration-300">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-semibold text-blue-800">Upload Images</span>
          </div>
          {onCancel && (
            <button
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              title="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* File Input */}
        <div className="relative">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full px-4 py-3 border-2 border-dashed border-blue-300 rounded-lg bg-white hover:bg-blue-50 transition-colors flex items-center justify-center gap-2 text-blue-600 font-medium text-sm"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Choose Images</span>
          </button>
        </div>

        {/* Image Previews */}
        {selectedImages.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-gray-600">
              {selectedImages.length} image(s) selected
            </div>
            <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
              {selectedImages.map((image, index) => (
                <div key={index} className="relative group">
                  <img
                    src={image.preview}
                    alt={image.name}
                    className="w-full h-20 object-cover rounded-lg border border-gray-200"
                  />
                  <button
                    onClick={() => handleRemoveImage(index)}
                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Remove"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload Button */}
        {selectedImages.length > 0 && (
          <button
            onClick={handleUpload}
            className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors text-sm"
          >
            Upload {selectedImages.length} Image(s)
          </button>
        )}
      </div>
    </div>
  );
};

// Main Chat Window UI Component
const ChatWindowUI = ({ isOpen = true, onClose, userEmail, onAgentConfig }) => {
  console.log("ChatWindowUI", isOpen, onClose, userEmail, onAgentConfig)
  // State for mute/unmute functionality
  const [isMuted, setIsMuted] = useState(false);

  // Live session state
  const [isCallActive, setIsCallActive] = useState(false);
  const [messages, setMessages] = useState([]); // {id, type: 'ai'|'user'|'status', content, timestamp}


  // eslint-disable-next-line no-unused-vars
  const [connectionStatus, setConnectionStatus] = useState({ status: 'disconnected', text: 'Disconnected' });
  const [currentSection, setCurrentSection] = useState(null);
  const [currentIntent, setCurrentIntent] = useState(null);
  
  // UI states for animations
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [currentSpeakingMessageId, setCurrentSpeakingMessageId] = useState(null);
  const [currentUserMessageId, setCurrentUserMessageId] = useState(null);
  
  // Image upload state
  const [imageRequirement, setImageRequirement] = useState(null);
  const [showImageUploader, setShowImageUploader] = useState(false);

  const serviceRef = useRef(null);
  const messagesEndRef = useRef(null);

  const addMessage = (content, type = 'ai') => {
    const newMessage = { 
      id: Date.now() + Math.random(), 
      type, 
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, newMessage]);
    
    // Simulate speaking states
    if (type === 'ai') {
      setIsAISpeaking(true);
      setCurrentSpeakingMessageId(newMessage.id);
      setTimeout(() => {
        setIsAISpeaking(false);
        setCurrentSpeakingMessageId(null);
      }, 3000);
    } else if (type === 'user') {
      setIsUserSpeaking(true);
      setCurrentUserMessageId(newMessage.id);
      setTimeout(() => {
        setIsUserSpeaking(false);
        setCurrentUserMessageId(null);
      }, 2000);
    }
  };
  
  const handleImageUpload = (images) => {
    console.log('📷 handleImageUpload called with', images.length, 'images');
    
    // Immediately hide the uploader when upload button is clicked
    setShowImageUploader(false);
    setImageRequirement(null);
    console.log('📷 Uploader hidden immediately when upload button clicked');
    
    // Add a loading message
    addMessage(`Uploading ${images.length} image${images.length > 1 ? 's' : ''}...`, 'status');
    
    // Process the upload
    if (serviceRef.current) {
      serviceRef.current.handleImageUpload(images);
    }
  };

  const removeStatusMessage = () => {
    setMessages(prev => prev.filter(m => m.type !== 'status'));
  };

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Hide uploader when imageRequirement becomes null
  useEffect(() => {
    if (!imageRequirement) {
      setShowImageUploader(false);
    }
  }, [imageRequirement]);

  // Get agentId from URL if present
  const agentId = useRef(null);
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      agentId.current = params.get('agentId');
    } catch {}
  }, []);

  // Initialize session service when modal opens
  useEffect(() => {
    if (!isOpen) return;

    // Build service with callbacks
    const service = new WebSocketSessionService({
      agentId: agentId.current || undefined,
      backendBaseUrl: 'http://localhost:3030',
      geminiApiKey: process.env.REACT_APP_GEMINI_API_KEY,
      onUpdateConnectionStatus: (status, text) => setConnectionStatus({ status, text }),
      onAddMessage: (content, type) => addMessage(content, type),
      onRemoveStatusMessage: () => removeStatusMessage(),
      onShowError: (msg) => addMessage(msg, 'status'),
      onShowSuccess: (msg) => addMessage(msg, 'status'),
      onAgentConfig: onAgentConfig || (() => {}),
      onCallStateChange: (active) => setIsCallActive(active),
      onSectionUpdate: (section) => setCurrentSection(section),
      onIntentUpdate: (intent) => setCurrentIntent(intent),
        onImageRequired: (requirement) => {
          console.log('📷 onImageRequired called with:', requirement);
          setImageRequirement(requirement);
          setShowImageUploader(!!requirement);
        },
        onRemoveStatusMessage: () => {
          console.log('📷 Removing status message');
          removeStatusMessage();
        },
        onAddCustomMessage: (message) => {
          console.log('📷 Adding custom message:', message);
          setMessages(prev => [...prev, message]);
        },
      onImageUploadComplete: (images) => {
        // Images uploaded successfully
      },
      // onConversationSummary: (summary) => addMessage(`Summary: ${summary}`, 'status'),
    });
    serviceRef.current = service;

    // Start session
    service.initializeSession(userEmail).catch(err => {
      addMessage('Failed to initialize session', 'status');
      console.error(err);
    });
    console.log("---->currentIntent", currentIntent)
    return () => {
      try {
        service.endSession();
      } catch {}
      serviceRef.current = null;
      setIsCallActive(false);
      setCurrentSection(null);
      setCurrentIntent(null);
      setMessages([]);
      setConnectionStatus({ status: 'disconnected', text: 'Disconnected' });
      setIsMuted(false);
    };
  }, [isOpen, userEmail]);

  // Handle mute toggle
  const handleMuteToggle = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (serviceRef.current) {
      serviceRef.current.toggleMute(next);
    }
  };

  // Handle end call
  const handleEndCall = () => {
    if (serviceRef.current) {
      serviceRef.current.endSession();
    }
    if (onClose) onClose();
  };

  // Add styles
  const styles = `
    .hide-scrollbar {
      -ms-overflow-style: none;
      scrollbar-width: none;
    }
    .hide-scrollbar::-webkit-scrollbar {
      display: none;
    }
  `;

  if (!isOpen) return null;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: styles }} />
      
      <div className="fixed inset-0 bg-glass-bg-strong backdrop-blur-xl z-50 flex items-center justify-center p-2 md:p-3 lg:p-4 animate-in fade-in duration-300" style={{minHeight: '100vh', minWidth: '100vw'}}>
        <div className="glass-card-strong w-full max-w-3xl h-[75vh] md:h-[70vh] lg:h-[75vh] flex flex-col overflow-hidden shadow-glass-2xl animate-in zoom-in-95 duration-300 slide-in-from-bottom-4 mx-auto rounded-lg" style={{visibility: 'visible', opacity: 1, position: 'relative'}}>
          
          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-3 md:space-y-4 bg-surface-gradient hide-scrollbar relative group">
            
            {/* Intent Progress Indicator */}
            {currentIntent && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                  <span className="text-sm font-medium text-blue-800">
                    Current Section: {currentSection?.name || 'Getting Started'}
                  </span>
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.length === 0 ? (
              <div className="flex items-center justify-center h-full text-gray-400">
                <p className="text-sm">Messages will appear here...</p>
              </div>
            ) : (
              messages.map((message, index) => {
                const isRecentMessage = index >= messages.length - 2;
                
                return (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.type === 'user' ? 'justify-end' : 'justify-start'
                    } ${isRecentMessage ? 'block' : 'hidden group-hover:block'}`}
                  >
                    <div className={`
                      ${message.type === 'user' ? 'order-1 ml-auto' : 'order-2 mr-auto'}
                      max-w-[65%] md:max-w-md
                    `}>
                      
                      {/* AI Message */}
                      {message.type === 'ai' && (
                        <div className="flex items-start gap-2 animate-in slide-in-from-left duration-300">
                          <div className="flex items-center gap-1 mt-1">
                            <div className="w-4 h-4 bg-button-gradient rounded-md flex items-center justify-center shadow-glow relative overflow-hidden">
                              <Bot className="w-2 h-2 text-white relative z-10" />
                            </div>
                            {currentSpeakingMessageId === message.id && isAISpeaking && (
                              <WaveAnimation 
                                isActive={true} 
                                colors="from-cyan-400 to-blue-500" 
                              />
                            )}
                          </div>
                          <div className="flex-1 relative">
                            {currentSpeakingMessageId === message.id && isAISpeaking && (
                              <GlowingEffect
                                glowColor="rgba(34, 197, 94, 0.8)"
                                className="absolute inset-0 rounded-lg"
                              />
                            )}
                            <div className="glass-card px-2.5 py-2 relative text-text-primary">
                              <div className={`absolute inset-0 rounded-md transition-all duration-500 ${
                                currentSpeakingMessageId === message.id && isAISpeaking
                                  ? 'bg-gradient-to-r from-blue-500/10 via-cyan-500/15 to-blue-500/10 animate-pulse' 
                                  : 'bg-gradient-to-r from-gray-500/5 to-gray-600/5'
                              }`}></div>
                              
                              <div className="relative z-10">
                                <div className="text-xs leading-tight font-medium">
                                  {message.content}
                                </div>
                                
                                <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-glass-border">
                                  <p className="text-xs opacity-50 font-medium">
                                    {message.timestamp?.toLocaleTimeString([], { 
                                      hour: '2-digit', 
                                      minute: '2-digit',
                                      hour12: true
                                    })}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* User Message */}
                      {message.type === 'user' && (
                        <div className="flex items-start gap-2 justify-end animate-in slide-in-from-right duration-300">
                          <div className="flex-1 relative">
                            {currentUserMessageId === message.id && isUserSpeaking && (
                              <GlowingEffect
                                glowColor="rgba(168, 85, 247, 0.8)"
                                className="absolute inset-0 rounded-lg"
                              />
                            )}
                            <div className="glass-card px-2.5 py-2 relative text-text-primary">
                              <div className={`absolute inset-0 rounded-md transition-all duration-500 ${
                                currentUserMessageId === message.id && isUserSpeaking
                                  ? 'bg-gradient-to-r from-blue-500/10 via-cyan-500/15 to-blue-500/10 animate-pulse' 
                                  : 'bg-gradient-to-r from-gray-500/5 to-gray-600/5'
                              }`}></div>
                              
                              <div className="relative z-10">
                                <div className="text-xs leading-tight font-medium">
                                  {message.content}
                                </div>
                                
                                <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-glass-border">
                                  <p className="text-xs opacity-50 font-medium">
                                    {message.timestamp?.toLocaleTimeString([], { 
                                      hour: '2-digit', 
                                      minute: '2-digit',
                                      hour12: true
                                    })}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 mt-1">
                            <div className="w-4 h-4 bg-button-secondary rounded-md flex items-center justify-center shadow-glow relative overflow-hidden">
                              <User className="w-2 h-2 text-white relative z-10" />
                              {currentUserMessageId === message.id && isUserSpeaking && (
                                <div className="absolute inset-0 animate-pulse bg-white/20 rounded-md"></div>
                              )}
                            </div>
                            {currentUserMessageId === message.id && isUserSpeaking && (
                              <WaveAnimation 
                                isActive={true} 
                                colors="from-cyan-400 to-blue-500" 
                              />
                            )}
                          </div>
                        </div>
                      )}
                      
                      {/* Status Message */}
                      {message.type === 'status' && (
                        <div className="flex justify-center">
                          <div className="glass-card px-3 py-2 text-xs text-slate-600 font-medium">
                            {message.content}
                          </div>
                        </div>
                      )}
                      
                      
                      {/* Image Message */}
                      {message.type === 'user-images' && Array.isArray(message.images) && (
                        <div className="flex items-start gap-2 justify-end animate-in slide-in-from-right duration-300">
                          <div className="flex-1 relative">
                            <div className="glass-card px-2.5 py-2 relative text-text-primary">
                              <div className="absolute inset-0 rounded-md bg-gradient-to-r from-gray-500/5 to-gray-600/5"></div>
                              
                              <div className="relative z-10 space-y-2">
                                <div className="text-xs leading-tight font-medium text-gray-700 mb-2">
                                  {message.content}
                                </div>
                                
                                {/* Image Grid */}
                                <div className="grid grid-cols-2 gap-2">
                                  {message.images.map((image, imgIndex) => (
                                    <div key={imgIndex} className="relative group cursor-pointer">
                                      <img
                                        src={image.preview || image.data}
                                        alt={image.name}
                                        className="w-full h-24 object-cover rounded-lg border border-gray-200 hover:border-blue-400 transition-colors"
                                        onClick={() => {
                                          // Open image in new tab for full view
                                          window.open(image.preview || image.data, '_blank');
                                        }}
                                      />
                                      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 transition-all rounded-lg flex items-center justify-center">
                                        <ImageIcon className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                                
                                <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-glass-border">
                                  <p className="text-xs opacity-50 font-medium">
                                    {message.timestamp?.toLocaleTimeString([], { 
                                      hour: '2-digit', 
                                      minute: '2-digit',
                                      hour12: true
                                    })}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 mt-1">
                            <div className="w-4 h-4 bg-button-secondary rounded-md flex items-center justify-center shadow-glow relative overflow-hidden">
                              <User className="w-2 h-2 text-white relative z-10" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            
            {/* Listening Indicators */}
            {isAISpeaking && !isUserSpeaking && (
              <ListeningIndicator side="user" />
            )}
            {isUserSpeaking && !isAISpeaking && (
              <ListeningIndicator side="ai" />
            )}
            
            {/* Image Uploader - Shown only when images are required */}
            {showImageUploader && imageRequirement && (
              <div className="mt-4">
                <ImageUploader 
                  onUpload={handleImageUpload}
                  onCancel={() => {
                    console.log('📷 Uploader cancelled');
                    setShowImageUploader(false);
                    setImageRequirement(null);
                  }}
                />
              </div>
            )}
            
            
            
            
            <div ref={messagesEndRef} />
          </div>

          {/* Control Buttons */}
          {isCallActive && (
            <div className="flex items-center justify-center gap-6 p-4">
              {/* Mute/Unmute Button */}
              <button
                onClick={handleMuteToggle}
                 className={`relative flex items-center justify-center w-10 h-10 rounded-full transition-all duration-300 shadow-lg hover:scale-105 active:scale-95 ${
                   isMuted ? 'bg-red-600 shadow-red-500/30 hover:bg-red-700' : 'bg-blue-600 shadow-cyan-500/30'
                 }`}
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                 <div className={`absolute inset-0 rounded-full transition-all duration-300 ${
                   isMuted ? 'bg-red-400/20' : 'bg-cyan-400/20'
                 }`}></div>
                {isMuted ? (
                  <MicOff className="w-5 h-5 text-white relative z-10" />
                ) : (
                  <Mic className="w-5 h-5 text-white relative z-10" />
                )}
              </button>

              <span className="text-sm font-medium text-text-primary opacity-70">
                {isMuted ? 'Unmute' : 'Mute'}
              </span>

              {/* End Call Button */}
              <button
                onClick={handleEndCall}
                className="relative flex items-center justify-center w-10 h-10 rounded-full bg-red-500 hover:bg-red-600 transition-all duration-300 shadow-lg shadow-red-500/30 hover:scale-105 active:scale-95"
                title="End call"
              >
                <div className="absolute inset-0 rounded-full bg-red-500/20 animate-pulse"></div>
                <Phone className="w-5 h-5 text-white relative z-10 rotate-[135deg]" />
              </button>

              <span className="text-sm font-medium text-text-primary opacity-70">
                End call
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default ChatWindowUI;