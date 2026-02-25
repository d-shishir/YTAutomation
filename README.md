# YTAutomation 🎬

A powerful automation platform for generating YouTube content using AI. Create scripts, visuals, and animations in one unified workspace.

## 🚀 Features

- **Brain-Canvas Interface**: A node-based editor for visualizing and managing your video production workflow.
- **AI Script Generation**: Generate high-quality VoiceOver scripts using Gemini, OpenAI, Claude, or Anthropic.
- **Multi-Provider Image Gen**: Integration with Pollinations (Enterprise support), DALL-E 3, and Google Imagen.
- **Animation Prompt Engine**: Automatically generate motion and camera movement descriptions alongside visual prompts.
- **Batch Generation**: Generate images for all scenes simultaneously with one click.
- **Studio Header**: Unified controls for project navigation, settings, and exporting.
- **Dynamic Preview**: Real-time canvas updates with AI-generated assets.

## 🛠️ Getting Started

### Prerequisites

- Node.js (v18+)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-repo/YTAutomation.git
   cd YTAutomation
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

### 🗝️ Configuration

Navigate to the **Settings** page within the app to configure your API keys:
- **Pollinations**: Enter your Enterprise API key for high-performance generation (uses `gen.pollinations.ai`).
- **Google Gemini**: Required for TTS and Script generation.
- **OpenAI / Claude / OpenRouter**: Optional providers for diverse AI model selection.

## 📖 How to Use

1. **Create a Project**: Start by choosing a topic or pasting a manual script in the **Script Node**.
2. **Generate Scenes**: Click **Generate Scene Prompts**. The AI will create visual and motion descriptions for each segment.
3. **Refine Prompts**: Use the **Inspector** or edit directly on the **Scene Nodes** to adjust image and animation details.
4. **Generate Assets**: 
   - Click **Generate All** in the header to generate images for the entire project.
   - Or click **Generate** on individual nodes.
5. **Export**: Once satisfied, use the **Export Outputs** button to download your project assets.

## 🏗️ Technology Stack

- **Frontend**: React + TypeScript + Vite
- **Styling**: Tailwind CSS + Shadcn UI
- **State Management**: Zustand
- **Graphics & Logic**: React Flow (Canvas Interface)
- **Database**: Dexie.js (IndexedDB for local project storage)

---
*Built with ❤️ for AI creators.*
