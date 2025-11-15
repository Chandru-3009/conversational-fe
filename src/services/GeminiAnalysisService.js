/**
 * GeminiAnalysisService
 * Handles car damage analysis using Gemini 2.5 Flash model
 * Analyzes images and text descriptions to provide repair cost estimates
 */

class GeminiAnalysisService {
  constructor(options = {}) {
    this.apiKey = options.apiKey || process.env.REACT_APP_GEMINI_API_KEY;
    this.baseUrl = 'https://generativelanguage.googleapis.com/v1beta';
    this.model = 'gemini-2.0-flash-exp';
    
    // Sample cost data in Saudi Riyal (SAR)
    this.sampleCostData = {
      parts: {
        "front bumper": { cost: 250, labor: 100, time: "2 hours" },
        "rear bumper": { cost: 280, labor: 100, time: "2 hours" },
        "headlight": { cost: 400, labor: 150, time: "3 hours" },
        "taillight": { cost: 350, labor: 120, time: "2.5 hours" },
        "side mirror": { cost: 180, labor: 80, time: "1.5 hours" },
        "door panel": { cost: 500, labor: 200, time: "4 hours" },
        "windshield": { cost: 600, labor: 250, time: "3 hours" },
        "rear windshield": { cost: 450, labor: 200, time: "2.5 hours" },
        "side window": { cost: 300, labor: 150, time: "2 hours" },
        "hood": { cost: 800, labor: 300, time: "5 hours" },
        "trunk lid": { cost: 700, labor: 250, time: "4 hours" },
        "fender": { cost: 400, labor: 180, time: "3 hours" },
        "grille": { cost: 200, labor: 100, time: "1.5 hours" },
        "door handle": { cost: 120, labor: 60, time: "1 hour" },
        "bumper trim": { cost: 150, labor: 80, time: "1.5 hours" }
      },
      laborRates: {
        "minor": 50,
        "moderate": 100,
        "major": 150,
        "extensive": 200
      },
      currency: "SAR"
    };
  }

  /**
   * Analyze car damage from images and description
   * @param {Array} images - Array of base64 image data
   * @param {string} description - Text description of damage
   * @returns {Promise<Object>} Analysis result with cost estimates
   */
  async analyzeCarDamage(images, description) {
    try {
      console.log('🔍 Starting car damage analysis...');
      
      if (!this.apiKey) {
        throw new Error('Gemini API key not provided');
      }

      if (!images || images.length === 0) {
        throw new Error('No images provided for analysis');
      }

      if (!description || description.trim() === '') {
        throw new Error('No description provided for analysis');
      }

      // Prepare the prompt with sample cost data
      const prompt = this.buildAnalysisPrompt(description);
      
      // Prepare image data for Gemini
      const imageParts = images.map(image => ({
        inline_data: {
          mime_type: this.getMimeTypeFromBase64(image.data),
          data: image.data.split(',')[1] // Remove data:image/jpeg;base64, prefix
        }
      }));

      // Prepare the request payload
      const requestBody = {
        contents: [{
          parts: [
            { text: prompt },
            ...imageParts
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          topK: 32,
          topP: 1,
          maxOutputTokens: 2048,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          }
        ]
      };

      // Make API call to Gemini
      const response = await fetch(
        `${this.baseUrl}/models/${this.model}:generateContent?key=${this.apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody)
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Gemini API error: ${errorData.error?.message || response.statusText}`);
      }

      const data = await response.json();
      
      if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
        throw new Error('Invalid response from Gemini API');
      }

      const analysisText = data.candidates[0].content.parts[0].text;
      console.log('🔍 Raw Gemini response:', analysisText);

      // Parse the JSON response
      const analysisResult = this.parseAnalysisResponse(analysisText);
      
      console.log('✅ Car damage analysis completed:', analysisResult);
      return analysisResult;

    } catch (error) {
      console.error('❌ Car damage analysis failed:', error);
      throw error;
    }
  }

  /**
   * Build the analysis prompt with sample cost data
   */
  buildAnalysisPrompt(description) {
    return `You are an expert automotive repair estimator. Analyze the uploaded car damage images and the provided description to estimate repair costs in Saudi Riyal (SAR).

DESCRIPTION: "${description}"

SAMPLE COST REFERENCE DATA (in Saudi Riyal - SAR):
${JSON.stringify(this.sampleCostData, null, 2)}

INSTRUCTIONS:
1. Analyze the uploaded images carefully to identify all damaged parts
2. Cross-reference with the description to understand the damage context
3. Use the sample cost data to estimate realistic repair costs
4. Consider labor charges based on damage severity
5. Provide estimates for both parts replacement and labor
6. Calculate total estimated cost including all components

REQUIRED JSON OUTPUT FORMAT:
{
  "car_part_analysis": [
    {
      "part_name": "Part Name",
      "damage_level": "Minor|Moderate|High|Severe",
      "part_cost": "XXX SAR",
      "labor_cost": "XXX SAR", 
      "estimated_time": "X hours"
    }
  ],
  "total_estimated_cost": "XXX SAR",
  "currency": "SAR",
  "summary": "Brief summary of damage and repair estimate"
}

IMPORTANT:
- Only return valid JSON, no additional text
- Use realistic cost estimates based on the sample data
- Consider Saudi market pricing
- Include all visible damage in analysis
- Be conservative but accurate in estimates`;
  }

  /**
   * Parse the Gemini response to extract JSON
   */
  parseAnalysisResponse(responseText) {
    try {
      // Try to find JSON in the response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const jsonString = jsonMatch[0];
      const parsedResult = JSON.parse(jsonString);

      // Validate the structure
      if (!parsedResult.car_part_analysis || !Array.isArray(parsedResult.car_part_analysis)) {
        throw new Error('Invalid JSON structure: missing car_part_analysis array');
      }

      if (!parsedResult.total_estimated_cost) {
        throw new Error('Invalid JSON structure: missing total_estimated_cost');
      }

      return parsedResult;

    } catch (error) {
      console.error('Failed to parse analysis response:', error);
      
      // Return a fallback response
      return {
        car_part_analysis: [
          {
            part_name: "Damage Assessment",
            damage_level: "Unknown",
            part_cost: "TBD SAR",
            labor_cost: "TBD SAR",
            estimated_time: "TBD hours"
          }
        ],
        total_estimated_cost: "TBD SAR",
        currency: "SAR",
        summary: "Unable to parse analysis results. Please contact support for manual assessment.",
        error: error.message
      };
    }
  }

  /**
   * Get MIME type from base64 data
   */
  getMimeTypeFromBase64(base64String) {
    if (base64String.startsWith('data:image/jpeg')) return 'image/jpeg';
    if (base64String.startsWith('data:image/png')) return 'image/png';
    if (base64String.startsWith('data:image/webp')) return 'image/webp';
    if (base64String.startsWith('data:image/gif')) return 'image/gif';
    return 'image/jpeg'; // Default
  }

  /**
   * Validate analysis result
   */
  validateAnalysisResult(result) {
    const requiredFields = ['car_part_analysis', 'total_estimated_cost', 'currency', 'summary'];
    
    for (const field of requiredFields) {
      if (!result[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }

    if (!Array.isArray(result.car_part_analysis)) {
      throw new Error('car_part_analysis must be an array');
    }

    if (result.car_part_analysis.length === 0) {
      throw new Error('car_part_analysis cannot be empty');
    }

    return true;
  }
}

export default GeminiAnalysisService;
