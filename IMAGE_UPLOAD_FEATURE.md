# Image Upload Feature Documentation

## Overview
The image upload feature allows users to upload multiple images during a conversation when the AI explicitly requests them. This feature integrates seamlessly with the existing chat flow without affecting current functionality.

---

## Key Features

✅ **Conditional Display** - Image uploader appears only when AI requests images  
✅ **Multi-Select Support** - Upload multiple images at once  
✅ **Image Preview** - View selected images before uploading  
✅ **Chat Integration** - Uploaded images display in the chat window  
✅ **Field Storage** - Images saved to the specific field in `completedFields`  
✅ **Full-Size View** - Click images to view in new tab  
✅ **Non-Intrusive** - Existing voice/text chat flow remains intact  

---

## How It Works

### 1. Image Requirement Detection

The system detects when images are required through two methods:

#### Method A: Explicit Flag in Intent Response
```javascript
// Backend LLM response includes:
{
  "isCompleted": false,
  "fields": {},
  "nextPrompt": "Please upload photos of your meal",
  "requiresImage": true,
  "imageFieldName": "meal_photos"
}
```

#### Method B: Field Type Detection
```javascript
// Intent configuration includes image field:
{
  "id": "meal_photo_intent",
  "intent": "Get user's meal photos",
  "fieldsToExtract": [
    {
      "name": "meal_photos",
      "type": "image",  // or "images", or contains "photo"/"image"/"picture"
      "description": "Photos of the user's meal"
    }
  ]
}
```

### 2. Image Upload Flow

```
┌─────────────────────────────────────────────────────────────┐
│ Step 1: AI Requests Image                                   │
│ "Can you please upload a photo of your meal?"               │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 2: Image Uploader Appears                              │
│ - User clicks "Choose Images"                               │
│ - Selects multiple images                                    │
│ - Previews shown in grid                                     │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 3: User Uploads                                        │
│ - Clicks "Upload X Image(s)"                                │
│ - Images converted to base64                                 │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 4: Images Displayed in Chat                            │
│ - Shows image grid in user message bubble                   │
│ - Click any image to view full size                         │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 5: Images Stored in Field                              │
│ completedFields.meal_photos = [image1, image2, ...]        │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 6: Conversation Continues                              │
│ AI: "Thanks! I can see you had a healthy salad..."         │
└─────────────────────────────────────────────────────────────┘
```

---

## Implementation Details

### WebSocketSessionService.js Changes

#### New State Variables
```javascript
// Line 70-72
this.currentImageRequirement = null;  // Tracks active image requirement
this.pendingImages = [];              // Temporarily stores uploaded images
```

#### New Callbacks
```javascript
// Line 21-22
onImageRequired: options.onImageRequired || (() => {}),
onImageUploadComplete: options.onImageUploadComplete || (() => {}),
```

#### New Methods

**`checkImageRequirement(requiresImage, imageFieldName)`** (Line 589-621)
- Detects if current intent requires images
- Checks explicit flag or field type
- Triggers `onImageRequired` callback

**`handleImageUpload(images)`** (Line 624-673)
- Processes uploaded images
- Stores in `completedFields[fieldName]`
- Adds to conversation history
- Displays in chat as 'user-images' message type
- Continues conversation flow

### ChatWindow.js Changes

#### New UI Component: ImageUploader (Line 45-160)
```javascript
const ImageUploader = ({ onUpload, onCancel }) => {
  // Features:
  // - File input with multi-select
  // - Image preview grid (3 columns)
  // - Remove individual images
  // - Upload button
  // - Cancel button
}
```

#### New State Variables
```javascript
// Line 185-186
const [imageRequirement, setImageRequirement] = useState(null);
const [showImageUploader, setShowImageUploader] = useState(false);
```

#### New Message Type: 'user-images' (Line 473-522)
- Displays uploaded images in grid format
- Hover effects on images
- Click to open full size in new tab
- Consistent with existing message styling

#### Conditional Rendering (Line 538-545)
```javascript
{showImageUploader && imageRequirement && (
  <ImageUploader 
    onUpload={handleImageUpload}
    onCancel={() => setShowImageUploader(false)}
  />
)}
```

---

## Usage Examples

### Example 1: Single Image Upload

**Agent Configuration:**
```json
{
  "sections": [
    {
      "name": "Profile Photo",
      "intents": [
        {
          "id": "profile_photo",
          "intent": "Get user's profile photo",
          "fieldsToExtract": [
            {
              "name": "profile_image",
              "type": "image",
              "description": "User's profile photo"
            }
          ]
        }
      ]
    }
  ]
}
```

**Conversation:**
```
AI: "Welcome! Let's get started. Can you upload a profile photo?"
[Image uploader appears]
User: [Uploads 1 image]
[Image displays in chat]
AI: "Great photo! Now let's move on to the next step..."
```

**Stored Data:**
```javascript
completedFields = {
  "profile_image": [
    {
      "name": "profile.jpg",
      "type": "image/jpeg",
      "size": 245678,
      "data": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
      "preview": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
    }
  ]
}
```

### Example 2: Multiple Meal Photos

**Agent Configuration:**
```json
{
  "sections": [
    {
      "name": "Meal Logging",
      "intents": [
        {
          "id": "breakfast_photos",
          "intent": "Get photos of breakfast meal",
          "fieldsToExtract": [
            {
              "name": "breakfast_images",
              "type": "images",
              "description": "Photos of breakfast from multiple angles"
            }
          ]
        }
      ]
    }
  ]
}
```

**Conversation:**
```
AI: "What did you have for breakfast?"
User: "I had oatmeal with berries"
AI: "Sounds nutritious! Could you share some photos of your meal?"
[Image uploader appears]
User: [Uploads 3 images - front view, top view, close-up]
[3 images display in 2-column grid in chat]
AI: "Perfect! I can see the oatmeal, blueberries, and strawberries. That's approximately..."
```

**Stored Data:**
```javascript
completedFields = {
  "breakfast_images": [
    { name: "breakfast1.jpg", type: "image/jpeg", data: "...", preview: "..." },
    { name: "breakfast2.jpg", type: "image/jpeg", data: "...", preview: "..." },
    { name: "breakfast3.jpg", type: "image/jpeg", data: "...", preview: "..." }
  ]
}
```

### Example 3: Backend LLM Triggered Upload

**Backend can dynamically request images:**
```javascript
// LLM Response:
{
  "id": "meal_description",
  "isCompleted": false,
  "fields": {},
  "nextPrompt": "That sounds delicious! Would you mind uploading a photo so I can better analyze the portion sizes?",
  "requiresImage": true,
  "imageFieldName": "meal_photo"
}
```

This allows the AI to adaptively request images based on the conversation context.

---

## UI/UX Features

### Image Uploader Component
- **Dashed border** - Clear visual indicator for file drop zone
- **Blue accent** - Consistent with app theme
- **Preview grid** - 3-column responsive grid
- **Remove buttons** - Individual image removal with hover effect
- **Upload count** - Shows "Upload X Image(s)"
- **Cancel option** - Close without uploading

### Image Display in Chat
- **Grid layout** - 2-column grid for multiple images
- **Hover effects** - Border color change on hover
- **Click to expand** - Opens full-size image in new tab
- **Image count** - Shows "Uploaded X image(s)"
- **Timestamp** - Consistent with other messages
- **User indicator** - User icon and styling match text messages

### Visual Consistency
- Uses existing `glass-card` styling
- Matches `border-blue-300` accent colors
- Consistent rounded corners (`rounded-lg`)
- Same shadow and animation effects
- Integrates with existing message flow

---

## Data Structure

### Image Object Format
```javascript
{
  name: "photo.jpg",           // Original filename
  type: "image/jpeg",           // MIME type
  size: 245678,                 // File size in bytes
  data: "data:image/jpeg;base64,...",     // Base64 encoded image
  preview: "data:image/jpeg;base64,..."   // Same as data (for display)
}
```

### Storage in completedFields
```javascript
completedFields = {
  // Other fields...
  "meal_photos": [
    { name: "...", type: "...", data: "...", preview: "..." },
    { name: "...", type: "...", data: "...", preview: "..." }
  ],
  "name": "John Doe",
  "age": 30,
  // ...
}
```

### Conversation History Entry
```javascript
conversationHistory.push({
  speaker: 'user',
  text: '[Uploaded 3 image(s)]'
});
```

---

## Integration with Existing Flow

### No Impact on Voice/Text Chat
- Voice recognition continues normally
- Text chat flow unaffected
- Image uploader only appears when needed
- Can be dismissed without breaking flow

### State Management
```javascript
// Image requirement triggers uploader
onImageRequired: (requirement) => {
  setImageRequirement(requirement);
  setShowImageUploader(!!requirement);
}

// Upload completes and clears state
handleImageUpload(images) => {
  serviceRef.current.handleImageUpload(images);
  setShowImageUploader(false);
  // Conversation continues automatically
}
```

### Intent Progression
```javascript
// After image upload
if (this.currentIntentResponse && this.currentIntentResponse.isCompleted) {
  this.moveToNextIntent();  // Move to next intent
} else {
  this.processCurrentIntent();  // Re-process current intent
}
```

---

## API Communication

### Image Upload Message to Backend
```javascript
// When user uploads images, service processes them
// Images are stored in completedFields
// Conversation continues with:
this.userLatestResponse = `I've uploaded ${images.length} image(s)`;
this.processCurrentIntent();  // Backend receives image confirmation
```

### Final Data Submission
```javascript
// At conversation end (Line 1274-1291)
{
  type: 'conversation_completed',
  sessionId: 'ameya_session_...',
  data: {
    completedFields: {
      name: "Sarah",
      age: 25,
      meal_photos: [
        { name: "...", type: "...", data: "base64...", preview: "base64..." },
        { name: "...", type: "...", data: "base64...", preview: "base64..." }
      ]
    },
    conversationHistory: [...],
    conversationSummary: [...],
    agentId: "nutrition_agent_v1"
  }
}
```

---

## Configuration Guide

### For Backend Developers

#### Option 1: Configure Intent Field Type
```javascript
{
  "intent": "Get meal photos",
  "fieldsToExtract": [
    {
      "name": "meal_photos",
      "type": "image",  // Triggers image uploader
      "description": "Photos of the meal"
    }
  ]
}
```

#### Option 2: LLM Returns Image Requirement
```javascript
// Instruct your LLM to return:
{
  "isCompleted": false,
  "fields": {},
  "nextPrompt": "Please upload photos of your meal",
  "requiresImage": true,        // Add this flag
  "imageFieldName": "meal_photos"  // Specify field name
}
```

### Field Name Patterns (Auto-Detection)
The system automatically detects image requirements if field name contains:
- `"image"`
- `"photo"`
- `"picture"`

Or field type is:
- `"image"`
- `"images"`

---

## Error Handling

### Invalid Image Types
```javascript
// File input restricts to images only
<input type="file" accept="image/*" multiple />
```

### Large Files
- Images converted to base64 (increases size ~33%)
- Consider implementing size limits if needed
- Browser memory limits apply

### Upload Cancellation
```javascript
// User can cancel without uploading
<button onClick={onCancel}>X</button>
```

### No Image Requirement
```javascript
handleImageUpload(images) {
  if (!this.currentImageRequirement) {
    console.warn('No image requirement active');
    return;
  }
  // Process images...
}
```

---

## Testing Checklist

✅ Image uploader appears only when AI requests images  
✅ Multi-select works correctly  
✅ Image previews display properly  
✅ Remove individual image works  
✅ Upload button enabled only when images selected  
✅ Cancel button closes uploader  
✅ Uploaded images display in chat  
✅ Click image to view full size  
✅ Images stored in correct field  
✅ Conversation continues after upload  
✅ Voice chat continues normally  
✅ Text messages unaffected  
✅ Intent progression works correctly  
✅ Final data includes images  

---

## Browser Compatibility

- ✅ Chrome/Edge (Full support)
- ✅ Firefox (Full support)
- ✅ Safari (Full support)
- ✅ Mobile browsers (Full support)

**Note:** File input with `multiple` attribute supported in all modern browsers.

---

## Future Enhancements

### Potential Improvements
1. **Image Compression** - Reduce base64 size before storage
2. **Cloud Storage** - Upload to S3/Cloudinary, store URLs instead
3. **Image Analysis** - AI vision analysis of uploaded images
4. **Drag & Drop** - Add drag-and-drop file upload
5. **Camera Capture** - Direct camera access on mobile
6. **Image Editing** - Crop/rotate before upload
7. **Progress Indicators** - Show upload progress for large files

---

## Troubleshooting

### Image Uploader Not Appearing

**Check:**
1. Intent has field with type "image" or name containing "image"/"photo"/"picture"
2. Backend response includes `requiresImage: true`
3. Callback `onImageRequired` is connected properly

### Images Not Storing

**Check:**
1. `currentImageRequirement` is set
2. Field name is correct
3. Images array is populated
4. Check browser console for errors

### Images Not Displaying

**Check:**
1. Message type is `'user-images'`
2. Content is an array
3. Image objects have `preview` or `data` property
4. Browser supports base64 images

---

## Summary

The conditional image upload feature seamlessly integrates with the existing chat flow, providing:

- **Non-intrusive** - Only appears when needed
- **User-friendly** - Multi-select with preview
- **Well-integrated** - Matches existing UI/UX
- **Properly stored** - Images saved to specific fields
- **Conversational** - Maintains natural chat flow

The implementation respects the existing voice-first architecture while adding powerful visual capabilities when required by the conversation context.
