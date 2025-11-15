# Image Upload Feature - Quick Start Guide

## 🚀 Quick Setup (5 Minutes)

### For Backend Developers

To enable image upload in your agent, use **one of these methods**:

#### Method 1: Field Type Configuration (Recommended)
```json
{
  "intent": "Get meal photos",
  "fieldsToExtract": [
    {
      "name": "meal_photos",
      "type": "image",
      "description": "Photos of the meal"
    }
  ]
}
```

#### Method 2: LLM Response Flag
```json
{
  "isCompleted": false,
  "fields": {},
  "nextPrompt": "Please upload photos of your meal",
  "requiresImage": true,
  "imageFieldName": "meal_photos"
}
```

#### Method 3: Auto-Detection (Field Name)
Use field names containing: `image`, `photo`, or `picture`
```json
{
  "fieldsToExtract": [
    { "name": "profile_picture" },  // ✅ Auto-detected
    { "name": "meal_image" },       // ✅ Auto-detected
    { "name": "food_photos" }       // ✅ Auto-detected
  ]
}
```

---

## 💡 User Experience

### What Users See:

1. **AI asks for images**
   ```
   AI: "Can you please upload a photo of your meal?"
   ```

2. **Image uploader appears automatically**
   - Blue bordered upload area
   - "Choose Images" button
   - Multi-select enabled

3. **User selects multiple images**
   - Preview grid (3 columns)
   - Remove button on each image
   - Upload count shown

4. **User clicks "Upload X Image(s)"**
   - Images appear in chat
   - Grid layout (2 columns)
   - Click to view full size

5. **Conversation continues naturally**
   ```
   AI: "Thanks! I can see you had a healthy salad with chicken and vegetables..."
   ```

---

## 📊 Data Storage

### Uploaded Images Format
```javascript
{
  "meal_photos": [
    {
      "name": "breakfast.jpg",
      "type": "image/jpeg",
      "size": 245678,
      "data": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
      "preview": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
    },
    // ... more images
  ]
}
```

### Stored in `completedFields`
Images are automatically merged with other collected data:
```javascript
completedFields = {
  "name": "Sarah",
  "age": 25,
  "meal_photos": [ /* image objects */ ],
  "dietary_preferences": ["vegetarian"]
}
```

---

## ✨ Key Features

✅ **Conditional** - Only appears when AI requests images  
✅ **Multi-select** - Upload multiple images at once  
✅ **Preview** - See images before uploading  
✅ **Clickable** - View full-size images  
✅ **Field-specific** - Images saved to correct field  
✅ **Non-intrusive** - Doesn't affect existing chat flow  

---

## 🎯 Common Use Cases

### Profile Photo
```json
{ "name": "profile_image", "type": "image" }
```

### Meal Tracking
```json
{ "name": "meal_photos", "type": "images" }
```

### Document Upload
```json
{ "name": "id_document", "type": "image" }
```

### Product Images
```json
{ "name": "product_images", "type": "images" }
```

---

## 🔧 Configuration Examples

### Example 1: Single Required Image
```json
{
  "id": "profile_photo",
  "intent": "Get user's profile photo",
  "fieldsToExtract": [
    {
      "name": "profile_image",
      "type": "image",
      "description": "User's profile photo",
      "isMandatory": true
    }
  ]
}
```

### Example 2: Multiple Optional Images
```json
{
  "id": "meal_photos",
  "intent": "Get photos of the meal (optional)",
  "fieldsToExtract": [
    {
      "name": "meal_images",
      "type": "images",
      "description": "Photos of the meal from different angles",
      "isMandatory": false
    }
  ]
}
```

### Example 3: Dynamic Request from LLM
```javascript
// Your LLM can dynamically request images based on conversation
if (userMentionsFood && !hasImage) {
  return {
    "isCompleted": false,
    "requiresImage": true,
    "imageFieldName": "food_photo",
    "nextPrompt": "That sounds delicious! Would you mind sharing a photo?"
  };
}
```

---

## 📱 Mobile Support

✅ Works on all mobile browsers  
✅ Access camera directly (via file input)  
✅ Touch-friendly interface  
✅ Responsive grid layout  

---

## 🚨 Troubleshooting

### Image Uploader Not Showing?

**Checklist:**
- [ ] Field type is `"image"` or `"images"`
- [ ] OR field name contains "image"/"photo"/"picture"  
- [ ] OR LLM response has `requiresImage: true`
- [ ] Check browser console for errors

### Images Not Saving?

**Checklist:**
- [ ] `imageFieldName` matches field definition
- [ ] Images uploaded successfully (check chat)
- [ ] Check `completedFields` object in console

---

## 📈 Performance Notes

- **File Size:** Images converted to base64 (~33% size increase)
- **Limit:** Browser memory limits apply (usually 5-10 images fine)
- **Optimization:** Consider server-side compression if needed

---

## 🎨 UI Customization

The image uploader uses your existing theme:
- `glass-card` styling
- `border-blue-300` accents
- Consistent shadows and animations
- Matches chat message styling

To customize, edit `ImageUploader` component in `ChatWindow.js` (Line 45-160)

---

## 📚 Full Documentation

For detailed implementation details, see:
- **`IMAGE_UPLOAD_FEATURE.md`** - Complete documentation
- **`INTENT_FLOW_ANALYSIS.md`** - Intent system overview

---

## 🎉 That's It!

Your agent now supports image uploads! Just configure your intents with image fields, and the UI handles the rest automatically.

**Next Steps:**
1. Add image field to your agent intents
2. Test the flow with a conversation
3. Access uploaded images in `completedFields`

Happy building! 🚀
