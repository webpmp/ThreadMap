# ThreadMap 🧶
<img src="https://github.com/webpmp/webpmp.github.io/blob/master/threadmap-hero.png" alt="ThreadMap Overview" width="100%" height="100%">

**ThreadMap** is a world-class interactive digital murder board and narrative canvas designed for writers, game masters, and creators. It allows you to visualize complex character webs, plot threads, and conceptual relationships in a dynamic, high-fidelity workspace.

![ThreadMap Overview](https://img.shields.io/badge/Status-Beta-red)
![Gemini API](https://img.shields.io/badge/Powered%20By-Google%20Gemini-blue)

## ✨ Features

- **Dynamic Character Cards**: Create detailed profiles for your cast, including images, personality tags, and custom fields.
- **Narrative Threads**: Connect characters with "yarn-like" strings. Customize connection strength, color, and labels to define relationships.
- **AI Narrative Assistant**:
  - **Auto-Generate Boards**: Provide a topic (e.g., "The Great Gatsby" or "Alien Biology") and watch the AI construct a full character map instantly.
  - **Deep Analysis**: Use the AI Assistant to identify plot holes, character conflicts, or hidden themes within your map.
  - **Auto-Fill Profiles**: Let AI help flesh out character backstories based solely on a name.
- **Immersion Themes**:
  - **Corkboard**: The classic detective look with pins and yarn.
  - **Whiteboard**: Clean, modern plotting with markers.
  - **Chalkboard**: Dusty, high-contrast aesthetic with chalk sketches.
- **Visual Annotations**: Draw directly on the board with markers or chalk to highlight key areas or group ideas.
- **Smart Layouts**: Toggle between Catenary (curved yarn), Hierarchy (structured trees), or Concentric (relational rings) views.

## 🚀 Tech Stack

- **Framework**: React 19 (ES6+ Modules)
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **AI Engine**: @google/genai (Gemini 3 Pro & Flash)
- **Persistence**: Browser LocalStorage for persistent board management

## 🛠️ Getting Started

1. **Prerequisites**: The application requires a valid Google Gemini API Key.
2. **Environment**: Ensure `process.env.API_KEY` is configured in your execution environment.
3. **Usage**:
   - **Panning**: Click and drag the empty board space.
   - **Zooming**: Use the zoom controls in the header or your mouse wheel.
   - **Connections**: Drag from the red "pins" at the top/bottom of any card to another card.
   - **Editing**: Double-click any card to flip it and edit its properties.

## 📂 Project Structure

- `App.tsx`: The main application controller and board engine.
- `components/Card.tsx`: The high-fidelity character card component (3D flip animation).
- `components/ConnectionLine.tsx`: SVG-based yarn/line rendering logic.
- `services/geminiService.ts`: Integration with the Gemini API for analysis and generation.
- `constants.ts`: Pre-defined themes, example boards, and UI constants.
- `types.ts`: TypeScript definitions for the board state and character schema.

## ⚖️ License

Built for creative minds. Aesthetics and functionality combined.
