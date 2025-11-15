# Intent Flow Analysis - ChatWindow & WebSocketSessionService

## Overview
This document explains how the system handles intent-based conversations, asking questions separately and storing extracted values.

---

## 1. Architecture Overview

### Components Involved:
- **ChatWindow.js** (UI Component) - Displays messages and tracks conversation state
- **WebSocketSessionService.js** (Service Layer) - Handles intent processing, conversation flow, and data storage
- **Backend WebSocket Server** - Processes intents using LLM and returns structured responses

---

## 2. How Intents Are Asked as Separate Questions

### 2.1 Intent Structure
Each agent has sections, and each section has multiple intents:

```javascript
agent: {
  sections: [
    {
      name: "Personal Information",
      intents: [
        {
          id: "3221",
          intent: "Get user's name",
          fieldsToExtract: [
            {
              name: "name",
              description: "User's preferred name",
              example: "John"
            }
          ]
        },
        {
          id: "3222",
          intent: "Get user's age",
          fieldsToExtract: [
            {
              name: "age",
              description: "User's age in years",
              example: "25"
            }
          ]
        }
      ]
    }
  ]
}
```

### 2.2 Sequential Intent Processing Flow

**Step 1: Start Conversation**
```javascript
// WebSocketSessionService.js - Line 446
startConversation() {
  // Load all sections with intents
  this.remainingSections = sections.filter(section => 
    section.intents && section.intents.length > 0
  );
  
  if (this.remainingSections.length > 0) {
    this.processSection(); // Start first section
  }
}
```

**Step 2: Process Section**
```javascript
// WebSocketSessionService.js - Line 458
processSection() {
  if (!this.remainingSections || this.remainingSections.length === 0) {
    this.completeConversation();
    return;
  }
  
  // Get next section from queue
  const section = this.remainingSections.shift();
  this.callbacks.onSectionUpdate(section); // Update UI
  this.startSectionIntents(section); // Start intents for this section
}
```

**Step 3: Start Intent Processing**
```javascript
// WebSocketSessionService.js - Line 469
startSectionIntents(section) {
  this.currentSection = section;
  this.currentIntent = section.intents[0]; // Get FIRST intent only
  this.intentRetryCount = 0;
  
  this.callbacks.onIntentUpdate(this.currentIntent); // Update UI
  this.processCurrentIntent(); // Process this ONE intent
}
```

**Step 4: Process Current Intent**
```javascript
// WebSocketSessionService.js - Line 533
processCurrentIntent() {
  if (!this.currentIntent) return;
  
  const nextIntent = this.getNextIntent(); // Peek at next intent
  
  // Build a prompt with ONLY current intent details
  const prompt = this.formatIntentPrompt(
    this.currentIntent,  // Current intent to ask about
    nextIntent,          // Next intent for context
    this.currentSection?.guidelines
  );
  
  this.sendIntentToLLM(prompt); // Send to backend
}
```

**Step 5: Format Intent Prompt**
```javascript
// WebSocketSessionService.js - Line 504
formatIntentPrompt(currentIntent, nextIntent, guidelines) {
  let prompt = `Intent ID:\n${currentIntent.id}\n\n`;
  prompt += `Current Intent:\n${currentIntent.intent}\n\n`;
  
  // List fields to extract for THIS intent only
  if (currentIntent.fieldsToExtract && currentIntent.fieldsToExtract.length > 0) {
    prompt += 'Fields to Extract:\n';
    currentIntent.fieldsToExtract.forEach(field => {
      prompt += `- ${field.name}: ${field.description}`;
      if (field.example) prompt += ` (e.g., ${field.example})`;
      prompt += '\n';
    });
  }
  
  // Add conversation history for context
  prompt += `\nConversation so far:\n${this.formatConversationHistory()}\n`;
  
  // Add user's latest response
  if (this.userLatestResponse) {
    prompt += `\nUser's latest response:\n${this.userLatestResponse}\n`;
  }
  
  return prompt;
}
```

### 2.3 How Questions Are Generated

The backend LLM receives the formatted prompt and generates a natural question:

**LLM System Prompt (Line 1190-1253):**
```javascript
setSystemPrompt(systemPrompt) {
  const enhancedSystemPrompt = `
    You are a friendly assistant. You will process one 'currentIntent' at a time.
    
    Your responsibilities:
    1. Analyze 'conversationHistory' and latest user reply
    2. Extract all fields required by 'currentIntent.expected_output'
    3. Assess if all fields are present (set 'isCompleted' to true/false)
    4. Generate nextPrompt:
       - If incomplete: ask about missing fields
       - If complete: transition to next intent
    
    Response format:
    {
      "id": "<currentIntent.id>",
      "isCompleted": true | false,
      "fields": { "<fieldName>": "<extractedValue>" },
      "nextPrompt": "<question or transition>"
    }
  `;
}
```

**Example Question Generation:**

*First Intent (Name):*
```javascript
// Backend receives:
Current Intent: "Get user's name"
Fields to Extract: [name]
User's latest response: null

// Backend generates:
{
  "id": "3221",
  "isCompleted": false,
  "fields": {},
  "nextPrompt": "Hi there! What's your name?"
}
```

*User responds: "I'm Sarah"*

```javascript
// Backend receives:
Current Intent: "Get user's name"
Fields to Extract: [name]
User's latest response: "I'm Sarah"

// Backend generates:
{
  "id": "3221",
  "isCompleted": true,
  "fields": { "name": "Sarah" },
  "nextPrompt": "Nice to meet you, Sarah! How old are you?"
}
```

---

## 3. How Values Are Stored

### 3.1 Storage Locations

#### A. Completed Fields (Final Storage)
```javascript
// WebSocketSessionService.js - Line 62
this.completedFields = {};  // Stores ALL extracted field values

// When intent is completed (Line 560-568):
processIntentResponse(intentResponse) {
  const { isCompleted, fields, nextPrompt } = intentResponse;
  
  if (isCompleted && fields) {
    // MERGE new fields into completedFields
    this.completedFields = { 
      ...this.completedFields,  // Keep existing
      ...fields                 // Add new ones
    };
  }
}
```

**Example Evolution:**
```javascript
// After first intent (name)
completedFields = { "name": "Sarah" }

// After second intent (age)
completedFields = { "name": "Sarah", "age": 25 }

// After third intent (dietary preferences)
completedFields = { 
  "name": "Sarah", 
  "age": 25, 
  "dietary_preferences": ["vegetarian", "gluten-free"]
}
```

#### B. Conversation History (Context Storage)
```javascript
// WebSocketSessionService.js - Line 63
this.conversationHistory = [];  // Array of all messages

// User speech is added (Line 990):
this.conversationHistory.push({ 
  speaker: 'user', 
  text: finalSpeech 
});

// AI response is added (Line 571):
this.conversationHistory.push({ 
  speaker: 'agent', 
  text: nextPrompt 
});
```

**Example:**
```javascript
conversationHistory = [
  { speaker: 'agent', text: "Hi there! What's your name?" },
  { speaker: 'user', text: "I'm Sarah" },
  { speaker: 'agent', text: "Nice to meet you, Sarah! How old are you?" },
  { speaker: 'user', text: "I'm 25 years old" },
  { speaker: 'agent', text: "Great! Do you have any dietary restrictions?" }
]
```

#### C. Current Intent State
```javascript
// WebSocketSessionService.js - Lines 59-61
this.currentSection = null;          // Current section being processed
this.currentIntent = null;           // Current intent being asked about
this.currentIntentResponse = null;   // Latest response from LLM
```

#### D. User Latest Response (Temporary)
```javascript
// WebSocketSessionService.js - Line 65
this.userLatestResponse = null;  // Most recent user input

// Set when user speaks (Line 989):
this.userLatestResponse = finalSpeech;
```

### 3.2 Value Extraction Process

**When user speaks:**
```javascript
// 1. Speech Recognition captures text (Line 862-883)
this.speechRecognition.onresult = (event) => {
  let finalTranscript = '';
  for (let i = event.resultIndex; i < event.results.length; i++) {
    if (event.results[i].isFinal) {
      finalTranscript += event.results[i][0].transcript;
    }
  }
  
  const userResponse = finalTranscript.trim();
  if (userResponse) {
    this.accumulateSpeech(userResponse);  // Accumulate speech
  }
};

// 2. Speech is accumulated and processed (Line 977-998)
processAccumulatedSpeech() {
  const finalSpeech = this.accumulatedSpeech.trim();
  
  // Store user response
  this.callbacks.onAddMessage(finalSpeech, 'user');  // Show in UI
  this.userLatestResponse = finalSpeech;             // Store temporarily
  this.conversationHistory.push({ 
    speaker: 'user', 
    text: finalSpeech 
  });
  
  // Send to LLM for processing
  if (this.currentIntentResponse && this.currentIntentResponse.isCompleted) {
    this.moveToNextIntent();  // Current intent done, move to next
  } else {
    this.processCurrentIntent();  // Re-process current intent
  }
}

// 3. LLM processes and extracts fields
// Backend returns: { isCompleted: true, fields: { name: "Sarah" } }

// 4. Values are stored (Line 560-578)
processIntentResponse(intentResponse) {
  this.currentIntentResponse = intentResponse;
  const { isCompleted, fields, nextPrompt } = intentResponse;
  
  // Store extracted values
  if (isCompleted && fields) {
    this.completedFields = { ...this.completedFields, ...fields };
  }
  
  // Store AI's next question
  if (nextPrompt) {
    this.conversationHistory.push({ speaker: 'agent', text: nextPrompt });
    this.callbacks.onAddMessage(nextPrompt, 'ai');  // Show in UI
  }
}
```

### 3.3 Moving to Next Intent

```javascript
// WebSocketSessionService.js - Line 580-598
moveToNextIntent() {
  const currentIndex = this.currentSection.intents.findIndex(
    intent => intent.id === this.currentIntent.id
  );
  
  // Check if more intents in current section
  if (currentIndex >= this.currentSection.intents.length - 1) {
    this.moveToNextSection();  // Section complete, move to next section
    return;
  }
  
  // Move to NEXT intent
  this.currentIntent = this.currentSection.intents[currentIndex + 1];
  this.intentRetryCount = 0;
  this.callbacks.onIntentUpdate(this.currentIntent);
  
  // Process the new current intent
  this.processCurrentIntent();  // Ask next question
}
```

---

## 4. UI Integration (ChatWindow.js)

### 4.1 Tracking Current Intent in UI
```javascript
// ChatWindow.js - Lines 58-59
const [currentSection, setCurrentSection] = useState(null);
const [currentIntent, setCurrentIntent] = useState(null);

// Updated via callbacks (Lines 130-131)
onSectionUpdate: (section) => setCurrentSection(section),
onIntentUpdate: (intent) => setCurrentIntent(intent),
```

### 4.2 Displaying Current Progress
```javascript
// ChatWindow.js - Lines 197-206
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
```

### 4.3 Displaying Messages
```javascript
// ChatWindow.js - Lines 53, 70-95
const [messages, setMessages] = useState([]);

const addMessage = (content, type = 'ai') => {
  const newMessage = { 
    id: Date.now() + Math.random(), 
    type,         // 'ai' | 'user' | 'status'
    content,      // The actual message text
    timestamp: new Date()
  };
  setMessages(prev => [...prev, newMessage]);
};

// Connected via callback (Line 124)
onAddMessage: (content, type) => addMessage(content, type),
```

---

## 5. Complete Flow Example

### Scenario: Collecting Name and Age

**Initial State:**
```javascript
completedFields = {}
currentSection = { name: "Personal Info", intents: [...] }
currentIntent = { id: "1", intent: "Get name", fieldsToExtract: [{ name: "name" }] }
conversationHistory = []
```

**Step 1: AI asks for name**
```javascript
// Backend generates first question
AI Response: {
  isCompleted: false,
  fields: {},
  nextPrompt: "Hi! What's your name?"
}

// Updated state:
conversationHistory = [{ speaker: 'agent', text: "Hi! What's your name?" }]
// UI shows: "Hi! What's your name?"
```

**Step 2: User responds**
```javascript
User says: "I'm Alex"

// Updated state:
userLatestResponse = "I'm Alex"
conversationHistory = [
  { speaker: 'agent', text: "Hi! What's your name?" },
  { speaker: 'user', text: "I'm Alex" }
]
// UI shows user message: "I'm Alex"

// System re-processes current intent with new user response
```

**Step 3: AI extracts name and moves to next intent**
```javascript
// Backend processes "I'm Alex" against name intent
AI Response: {
  isCompleted: true,
  fields: { name: "Alex" },
  nextPrompt: "Nice to meet you, Alex! How old are you?"
}

// Updated state:
completedFields = { name: "Alex" }  // ✅ Value stored!
currentIntent = { id: "2", intent: "Get age", fieldsToExtract: [{ name: "age" }] }
conversationHistory = [
  { speaker: 'agent', text: "Hi! What's your name?" },
  { speaker: 'user', text: "I'm Alex" },
  { speaker: 'agent', text: "Nice to meet you, Alex! How old are you?" }
]
// UI shows: "Nice to meet you, Alex! How old are you?"
```

**Step 4: User provides age**
```javascript
User says: "I'm 28"

// Updated state:
userLatestResponse = "I'm 28"
conversationHistory = [
  { speaker: 'agent', text: "Hi! What's your name?" },
  { speaker: 'user', text: "I'm Alex" },
  { speaker: 'agent', text: "Nice to meet you, Alex! How old are you?" },
  { speaker: 'user', text: "I'm 28" }
]
```

**Step 5: AI extracts age**
```javascript
// Backend processes "I'm 28" against age intent
AI Response: {
  isCompleted: true,
  fields: { age: 28 },
  nextPrompt: "Perfect! Thanks for sharing that."
}

// Final state:
completedFields = { name: "Alex", age: 28 }  // ✅ Both values stored!
conversationHistory = [
  { speaker: 'agent', text: "Hi! What's your name?" },
  { speaker: 'user', text: "I'm Alex" },
  { speaker: 'agent', text: "Nice to meet you, Alex! How old are you?" },
  { speaker: 'user', text: "I'm 28" },
  { speaker: 'agent', text: "Perfect! Thanks for sharing that." }
]

// All intents completed, conversation ends
```

---

## 6. Key Design Patterns

### 6.1 Sequential Processing
- **Only ONE intent is active at a time**
- Next intent is NOT processed until current one is complete
- Prevents confusion and maintains conversation flow

### 6.2 State Machine Pattern
```
[Start] → [Process Section] → [Process Intent] → [Get User Response]
           ↑                                              ↓
           |                                    [Is Intent Complete?]
           |                                         ↙         ↘
           |                                      Yes          No
           |                                       ↓            ↓
           └─────── [Move to Next Intent] ←──────┘     [Ask Again]
```

### 6.3 Accumulative Storage
- Values are ADDED to `completedFields`, never replaced
- Each intent contributes its fields to the final dataset
- Final dataset contains ALL extracted information

### 6.4 Retry Mechanism
```javascript
// WebSocketSessionService.js - Line 66-67
this.intentRetryCount = 0;
this.maxIntentRetries = 3;

// If intent fails, can retry up to 3 times before moving on
```

---

## 7. Data Persistence

### 7.1 Sending Completed Data
```javascript
// WebSocketSessionService.js - Line 1274-1291
sendCompletedDataToServer() {
  const completedData = {
    type: 'conversation_completed',
    sessionId: this.sessionId,
    data: {
      completedFields: this.completedFields,        // ✅ All extracted values
      conversationHistory: this.conversationHistory, // Full conversation
      conversationSummary: this.conversationSummary, // Summarized version
      agentId: this.agent?.id,
    },
    timestamp: Date.now(),
  };
  
  this.websocket.send(JSON.stringify(completedData));
}
```

### 7.2 What Gets Saved
```javascript
{
  "sessionId": "ameya_session_1234567890_abc123",
  "data": {
    "completedFields": {
      "name": "Alex",
      "age": 28,
      "email": "alex@example.com",
      "dietary_preferences": ["vegetarian"],
      "goal": "lose weight"
    },
    "conversationHistory": [
      { "speaker": "agent", "text": "Hi! What's your name?" },
      { "speaker": "user", "text": "I'm Alex" },
      // ... full history
    ],
    "agentId": "nutrition_agent_v1"
  },
  "timestamp": 1699564800000
}
```

---

## 8. Summary

### How Intents Are Asked Separately:
1. **One at a time**: Only one intent is active per conversation turn
2. **Sequential queue**: Intents are processed in order from sections
3. **Completion-based progression**: Next intent starts only when current is complete
4. **LLM-generated questions**: Natural language questions created based on intent definition
5. **Context-aware**: Each question considers conversation history

### How Values Are Stored:
1. **Central storage**: `completedFields` object accumulates all values
2. **Merge strategy**: New fields are merged, preserving previous ones
3. **Conversation history**: Parallel storage of full conversation text
4. **Temporary state**: `userLatestResponse` holds current input being processed
5. **Final persistence**: Complete dataset sent to backend when conversation ends

### Key Benefits:
- ✅ Clear separation of concerns
- ✅ Natural conversation flow
- ✅ Reliable data extraction
- ✅ Complete context preservation
- ✅ Easy to debug and extend
