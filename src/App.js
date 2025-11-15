"use client"

import { useState } from "react"
import Header from "./components/Header"
import StatusSection from "./components/StatusSection"
import ChatWindow from "./components/ChatWindow"
import DietEntries from "./components/DietEntries"
import ToastContainer from "./components/ToastContainer"
import Footer from "./components/ui/Footer"
import { Button } from "./components/ui/Button"
import { Mic, PhoneCall, Activity, Car, Calendar, FileText, Calendar as CalendarIcon, TrendingUp, Clock, Award, Mail, X, Wrench, Camera } from "lucide-react"
import ParticlesBackground from "./components/ui/ParticlesBackground"

function App() {
  // Static data for UI
  const dietEntries = []
  const toasts = []
  const status = "Ready to chat! Click the microphone below to start our conversation"
  const welcomeText = "Hello! 🚗 Does your car need service today?"
  const showTypewriter = true
  
  // UI State Management
  const [uiState, setUiState] = useState("hero") // hero, conversation
  
  // Chat Modal State
  const [isChatModalOpen, setIsChatModalOpen] = useState(false)
  const [persistedUserEmail, setPersistedUserEmail] = useState("")
  
  // Microphone Permission Popup State
  const [isMicPermissionPopupOpen, setIsMicPermissionPopupOpen] = useState(false)
  const [popupStep, setPopupStep] = useState("email") // "email" or "microphone"
  const [userEmail, setUserEmail] = useState("")
  const [emailError, setEmailError] = useState("")
  
  // Voice Button States for Micro-interactions
  const [isVoiceButtonHovered, setIsVoiceButtonHovered] = useState(false)
  const [isVoiceButtonActive, setIsVoiceButtonActive] = useState(false)

  // Email validation function
  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  // Handle email submission
  const handleEmailContinue = () => {
    // ---->2
    setEmailError("")
    
    if (!userEmail.trim()) {
      setEmailError("Please enter your email address")
      return
    }
    
    if (!validateEmail(userEmail)) {
      setEmailError("Please enter a valid email address")
      return
    }
    
    // Move to microphone step
    setPopupStep("microphone")
  }

  // Handle voice button click - go directly to chat
  const handleVoiceButtonClick = () => {
    // ---->1
    setIsVoiceButtonActive(true)
    setTimeout(() => setIsVoiceButtonActive(false), 300)
    
    // Skip email entry and go directly to chat
    setPersistedUserEmail("user@sacmotors.com") // Default email for demo
    setIsChatModalOpen(true)
  }

  // Handle microphone permission popup actions
  const handleAllowMicrophone = () => {
    // Persist email for chat session before resetting popup state
    setPersistedUserEmail(userEmail)
    setIsMicPermissionPopupOpen(false)
    // --->4
    setIsChatModalOpen(true)
    // Reset popup state
    setPopupStep("email")
    setUserEmail("")
    setEmailError("")
  }

  const handleNotNow = () => {
    setIsMicPermissionPopupOpen(false)
    // Reset popup state
    setPopupStep("email")
    setUserEmail("")
    setEmailError("")
  }

  // Handle close popup button click
  const handleClosePopup = () => {
    setIsMicPermissionPopupOpen(false)
    // Reset popup state
    setPopupStep("email")
    setUserEmail("")
    setEmailError("")
  }

  const handleBackToHero = () => {
    setUiState("hero")
  }

  const formatTime = (timeString) => {
    return new Date(timeString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const formatMealType = (mealType) => {
    return mealType.charAt(0).toUpperCase() + mealType.slice(1)
  }

  const removeToast = (id) => {
    // Placeholder function for UI
  }

  return (
    <div className="min-h-screen flex flex-col">
      <ParticlesBackground />
      {/* Main Content Container */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 lg:px-6 flex-grow">
        {/* Hero Section */}
        {uiState === "hero" && (
          <div className="min-h-screen flex items-center justify-center py-8">
            <div className="w-full max-w-3xl mx-auto text-center space-y-8">
              {/* Header Component */}
              <div className="space-y-6">
                <Header />
                
                {/* Welcome Message with Typewriter Effect */}
                {showTypewriter && welcomeText && (
                  <div className="max-w-xl mx-auto text-center space-y-4">
                    <p className="text-xl text-slate-900 font-bold mb-3">
                      {welcomeText}
                    </p>
                  </div>
                )}
              </div>

              {/* Action Section */}
              <div className="space-y-8">
                {/* Primary Voice Button */}
                <div className="flex flex-col items-center space-y-4">
                  <div className="flex items-center justify-center">
                    <div className="relative w-28 h-28">
                       {/* Minimal Wave Ping */}
                       <div className="absolute inset-0 pointer-events-none">
                         <div 
                           className="absolute inset-0.5 rounded-full bg-orange-400/25 animate-ping" 
                           style={{animationDuration: '2s'}}
                         ></div>
                         <div 
                           className="absolute inset-1 rounded-full bg-blue-300/15 animate-ping" 
                           style={{animationDuration: '2.5s', animationDelay: '0.5s'}}
                         ></div>
                       </div>
                      {/* Voice Button */}
                      <button
                        onClick={handleVoiceButtonClick}
                        onMouseEnter={() => setIsVoiceButtonHovered(true)}
                        onMouseLeave={() => setIsVoiceButtonHovered(false)}
                         className={`
                           absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2
                           w-20 h-20
                           rounded-full bg-gradient-to-br from-blue-600 to-orange-500
                           flex items-center justify-center text-white cursor-pointer 
                           transition-all duration-300 ease-out shadow-lg
                           hover:shadow-xl hover:shadow-blue-500/25
                           ${isVoiceButtonHovered ? 'scale-110' : ''}
                           ${isVoiceButtonActive ? 'scale-95' : ''}
                         `}
                      >
                        <PhoneCall className="w-10 h-10 transition-all duration-300 relative z-10" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="text-center space-y-2">
                     <div className="flex items-center justify-center gap-2">
                       <Mic className="w-4 h-4 text-orange-600" />
                       <p className="text-slate-600 font-medium text-sm max-w-sm">
                         Tap to talk about your car problem
                       </p>
                     </div>
                  </div>
                </div>

                {/* Feature Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl mx-auto">
                  {[
                    { 
                      icon: Camera, 
                      iconColor: "text-blue-600", 
                      bgColor: "bg-blue-50",
                      title: "Describe Problem", 
                      desc: "Tell me about your car issue or upload a photo",
                      features: ["Smart recognition", "Photo analysis", "Issue diagnosis"]
                    },
                    { 
                      icon: Calendar, 
                      iconColor: "text-green-600", 
                      bgColor: "bg-green-50",
                      title: "Book Appointment", 
                      desc: "Choose a convenient time for your car repair",
                      features: ["Available slots", "Service scheduling", "Reminder alerts"]
                    },
                    { 
                      icon: FileText, 
                      iconColor: "text-orange-600", 
                      bgColor: "bg-orange-50",
                      title: "Get Quotation", 
                      desc: "Get instant repair cost estimate",
                      features: ["Price estimates", "Parts cost", "Labor charges"]
                    }
                  ].map((item, index) => {
                    const IconComponent = item.icon;
                    return (
                      <div key={index} className="bg-white border border-slate-200 rounded-xl p-4 
                                                text-left group hover:shadow-lg transition-all duration-300
                                                hover:border-slate-300 flex flex-col items-start">
                        <div className={`w-10 h-10 ${item.bgColor} rounded-lg 
                                       flex items-center justify-center mb-3 
                                       group-hover:scale-110 transition-transform duration-300`}>
                          <IconComponent className={`w-5 h-5 ${item.iconColor}`} />
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mb-2">
                          {item.title}
                        </h3>
                        <p className="text-slate-600 font-medium mb-3 leading-relaxed text-sm">
                          {item.desc}
                        </p>
                        <div className="space-y-1 text-left w-full">
                          {item.features.map((feature, featureIndex) => (
                            <div key={featureIndex} className="flex items-center gap-1.5 text-xs text-slate-500">
                              <div className="w-4 flex-shrink-0 flex items-center">
                                <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
                              </div>
                              <span className="font-medium">{feature}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Conversation Section */}
        {uiState === "conversation" && (
          <div className="min-h-screen py-6 space-y-6">
            {/* Header with Back Button */}
            <div className="max-w-3xl mx-auto">
              <div className="flex items-center justify-between py-3">
                <Button
                  onClick={handleBackToHero}
                  variant="ghost"
                  className="text-slate-600 hover:text-slate-900 flex items-center gap-2 
                           font-medium text-sm"
                >
                  ← Back to Home
                </Button>
              </div>
            </div>

            {/* Status Section */}
            <div className="max-w-2xl mx-auto">
              <StatusSection status={status} isRecording={false} />
            </div>

            {/* Nutrition Summary Section */}
            {dietEntries.length > 0 && (
              <div className="max-w-3xl mx-auto">
                <div className="mb-6 text-center">
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <div className="w-6 h-6 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Activity className="w-3 h-3 text-blue-600" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">
                      Today's Nutrition Summary
                    </h2>
                    <div className="w-6 h-6 bg-green-100 rounded-lg flex items-center justify-center">
                      <TrendingUp className="w-3 h-3 text-green-600" />
                    </div>
                  </div>
                  <p className="text-slate-600 font-medium mb-4 text-sm">
                    Track your progress toward your daily goals
                  </p>
                  
                  {/* Stats */}
                  <div className="flex items-center justify-center gap-4 
                                bg-white border border-slate-200 py-3 px-4 rounded-lg shadow-sm">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-blue-600" />
                      <span className="text-xs text-slate-600 font-medium">Today</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-amber-600" />
                      <span className="text-xs text-slate-600 font-medium">Real-time</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3 h-3 text-purple-600" />
                      <span className="text-xs text-slate-600 font-medium">Goals</span>
                    </div>
                  </div>
                </div>
                <DietEntries 
                  entries={dietEntries}
                  formatMealType={formatMealType}
                  formatTime={formatTime}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
      
      {/* Microphone Permission Popup */}
      {isMicPermissionPopupOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full mx-auto text-center shadow-xl hover:shadow-2xl transition-all duration-300 relative">
            {/* Close Button */}
            <button
              onClick={handleClosePopup}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 rounded-full p-1"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            
            {/* Email Step */}
            {popupStep === "email" && (
              <div className="transition-all duration-300 ease-in-out">
                <div className="flex items-center justify-center mb-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                    <Mail className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">
                  Get Started
                </h2>
                <p className="text-slate-600 text-sm mb-6">
                  Enter your email to begin your AI auto service conversation
                </p>
                <div className="space-y-4">
                  <div className="text-left">
                    <input
                      type="email"
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleEmailContinue()}
                      placeholder="Enter your email address"
                      className={`w-full px-4 py-3 border rounded-lg text-sm font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        emailError 
                          ? 'border-red-300 bg-red-50 text-red-900 placeholder-red-400' 
                          : 'border-slate-300 bg-white text-slate-900 placeholder-slate-500 hover:border-slate-400'
                      }`}
                      autoFocus
                    />
                    {emailError && (
                      <p className="text-red-600 text-xs mt-2 font-medium">{emailError}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={handleEmailContinue}
                      className="bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    >
                      Continue
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Microphone Permission Step */}
            {/* --->3 */}
            {popupStep === "microphone" && (
              <div className="transition-all duration-300 ease-in-out">
                <div className="flex items-center justify-center mb-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                    <Mic className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">
                  Enable Microphone
                </h2>
                <p className="text-slate-600 text-sm mb-6">
                  To chat with Ameya, please allow us to use your microphone
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={handleAllowMicrophone}
                    className="bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  >
                    Allow Microphone
                  </button>
                  <button
                    onClick={handleNotNow}
                    className="bg-white border border-slate-200 text-slate-700 font-semibold py-3 px-6 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2"
                  >
                    Not now
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Chat Modal */}
      <ChatWindow 
        isOpen={isChatModalOpen}
        onClose={() => setIsChatModalOpen(false)}
        userEmail={persistedUserEmail}
      />
      
      {/* Footer */}
      <Footer />
    </div>
  )
}

export default App