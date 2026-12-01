# AirDraw AI — Gesture-Controlled Virtual Drawing

AirDraw is a browser-based virtual drawing application that lets you create artwork using hand gestures captured through your webcam. It uses **MediaPipe Hands** for hand tracking and **MediaPipe Selfie Segmentation** for optional camera background effects.

No mouse or drawing tablet is needed for the main drawing interaction.

## Features

- **Gesture drawing:** Raise one finger to draw on the canvas.
- **Pointer movement:** Raise two fingers to move the pointer without drawing.
- **Color selection:** Raise three fingers and move your hand horizontally to select a color.
- **Eraser:** Raise four fingers to erase parts of your drawing.
- **Clear canvas:** Hold up five fingers briefly to clear the canvas.
- **Undo:** Revert the most recent drawing action.
- **Save artwork:** Download your canvas as an image.
- **Canvas backgrounds:** Choose from Midnight, Nebula, Blueprint, Obsidian, and Sketchbook themes.
- **Camera effects:** Toggle effects such as blur, black, gradient, galaxy, and neon.
- **Gesture guide:** Show or hide the on-screen gesture reference.

## Technologies

- HTML5
- CSS3
- JavaScript
- HTML Canvas 2D API
- MediaPipe Hands
- MediaPipe Selfie Segmentation
- Webcam access through the browser

## Run locally

This is a static front-end project. It does not require a Node.js build step or a backend server.

1. Clone this repository:

   ```bash
   git clone https://github.com/umershahid8901-sup/air-draw.git
   cd air-draw
   ```

2. Start a local web server from the project directory. For example, with Python:

   ```bash
   python -m http.server 8000
   ```

3. Open **http://localhost:8000** in a modern browser.
4. Wait for the hand-tracking models to load, select **Start Drawing**, and allow webcam access.
5. Use the gesture guide displayed in the app to control the canvas.

> **Important:** Webcam access generally requires a secure context. Use `localhost` for local development or serve the app over HTTPS when hosting it. An ordinary `file://` URL may not allow camera access.

## External dependencies

The application loads MediaPipe browser scripts and model assets from the jsDelivr CDN. An internet connection is therefore required when loading the app and its models. Hand tracking and segmentation are run in the browser; webcam permission is required.

## Project structure

```text
air-draw/
├── index.html    # Application layout and MediaPipe script imports
├── style.css     # Interface styling and responsive layout
├── app.js        # Webcam, hand tracking, gestures, and canvas logic
├── LICENSE       # MIT License
└── README.md
```

## License

This project is distributed under the MIT License. See [LICENSE](LICENSE) for details.

---

Built as an interactive computer-vision and human-computer interaction project.
