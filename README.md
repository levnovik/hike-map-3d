# 🏔️ Hike Map 3D

A modern web application for visualizing and analyzing hiking paths on a 3D globe using CesiumJS. Upload GPX files to see your hikes in stunning 3D with detailed elevation profiles and analytics.

![Hike Map 3D](screenshot.png)

## ✨ Features

- **3D Globe Visualization**: Interactive 3D map powered by CesiumJS with satellite imagery and terrain
- **GPX File Support**: Upload and parse GPX files from GPS devices and hiking apps
- **Elevation Analysis**: Detailed elevation profiles with gain/loss calculations
- **Interactive Analytics**: Track statistics including distance, duration, difficulty rating
- **Path Visualization**: Color-coded trails with waypoint markers for start, end, and peaks
- **Multiple Map Layers**: Toggle between satellite imagery, topographic maps, and OpenStreetMap
- **Terrain Controls**: Enable/disable 3D terrain and adjust lighting
- **Export Functionality**: Export track analysis data as JSON

## 🚀 Quick Start

### Prerequisites

- Modern web browser with WebGL support
- Local HTTP server (Python, Node.js, or any web server)

### Installation

1. **Clone or download** this repository to your local machine

2. **Start a local web server** in the project directory:

   ```bash
   # Using Python 3
   python -m http.server 8080

   # Using Python 2
   python -m SimpleHTTPServer 8080

   # Using Node.js (if you have http-server installed)
   npx http-server -p 8080
   ```

3. **Open your browser** and navigate to:
   ```
   http://localhost:8080
   ```

### Sample Data

The application comes with three sample GPX files:
- **Mountain Ridge Trail**: Challenging 12km mountain hike with 800m elevation gain
- **Pacific Coast Trail**: Easy 8km coastal walk with minimal elevation
- **Forest Loop Trail**: Moderate 6km forest loop with 400m elevation gain

Click the "📁 Load Sample Hikes" button to load these automatically.

## 📖 Usage Guide

### Loading GPX Files

1. **Upload Files**: Click "Choose Files" and select one or more `.gpx` files
2. **Load Samples**: Click "📁 Load Sample Hikes" to load demonstration data
3. **View Tracks**: Loaded tracks appear in the left panel with basic statistics

### Analyzing Tracks

1. **Select Track**: Click on any track in the list to select it
2. **View Analysis**: The analysis panel opens automatically showing:
   - Basic statistics (distance, elevation, duration)
   - Elevation profile chart
   - Difficulty rating and recommendations
   - Speed analysis (if time data available)
3. **Navigate**: Use "🎯 Fly to Track" to center the map on the selected track

### Map Controls

- **🗺️ Toggle Terrain**: Enable/disable 3D terrain visualization
- **🌅 Day/Night**: Switch between day and night lighting
- **🏠 Reset View**: Return to default camera position
- **👁️ View Options**: Toggle elevation colors, waypoints, and ground clamping

### Interactive Features

- **Mouse Controls**:
  - Left click + drag: Rotate view
  - Right click + drag: Pan
  - Scroll wheel: Zoom in/out
- **Track Highlighting**: Selected tracks are highlighted in cyan
- **Waypoint Markers**: Start (green), end (red), and peak (gold) markers
- **Draggable Panels**: Drag control and analysis panels by their header bars

## 🛠️ Technical Details

### Architecture

- **Frontend**: Vanilla JavaScript with ES6 modules
- **3D Visualization**: CesiumJS 1.112
- **Charts**: Chart.js for elevation profiles
- **Styling**: Tailwind CSS via CDN
- **File Format**: GPX 1.1 standard support

### File Structure

```
hike-map-3d/
├── index.html              # Main application page
├── src/
│   ├── main.js             # Application entry point
│   ├── components/
│   │   └── ui.js           # UI controller and interactions
│   └── services/
│       ├── cesium.js       # 3D map and visualization
│       ├── gpxParser.js    # GPX file parsing
│       ├── analytics.js    # Track analysis algorithms
│       └── dataLoader.js   # Data loading utilities
├── data/
│   └── gpx/               # Sample GPX files
│       ├── sample_mountain_trail.gpx
│       ├── coastal_walk.gpx
│       └── forest_loop.gpx
└── README.md              # This file
```

### GPX Support

The application supports standard GPX 1.1 features:
- **Track points** (`<trkpt>`) with latitude, longitude, elevation, and time
- **Track segments** (`<trkseg>`) for multi-segment routes
- **Waypoints** (`<wpt>`) as individual points of interest
- **Metadata** including track name, description, and creator
- **Extensions** for heart rate, cadence, temperature, and speed data

### Browser Compatibility

- **Chrome**: ✅ Recommended (best WebGL performance)
- **Firefox**: ✅ Supported
- **Safari**: ✅ Supported (macOS/iOS)
- **Edge**: ✅ Supported

## 🔧 Development

### Adding New Features

1. **Services**: Add new functionality in `src/services/`
2. **Components**: Create UI components in `src/components/`
3. **Main App**: Update `src/main.js` to integrate new features

### Customization

- **Colors**: Modify track colors in `gpxParser.js`
- **Map Layers**: Add new imagery providers in `cesium.js`
- **Analysis**: Extend analytics algorithms in `analytics.js`
- **UI Styling**: Update CSS in `index.html`

## 📊 Analytics Features

### Track Statistics
- Total distance and duration
- Elevation gain, loss, and net change
- Average and maximum speed
- Moving time vs. stopped time

### Difficulty Rating
Automatically calculated based on:
- Distance (longer = harder)
- Elevation gain (more gain = harder)
- Steepness (grade percentage)
- Duration (longer = harder)

### Elevation Analysis
- Smoothed elevation profiles to reduce GPS noise
- Elevation extremes (min/max/average)
- Detailed gain/loss calculations
- Visual elevation charts

## 🚨 Troubleshooting

### Common Issues

**Q: The map doesn't load**
- Check browser console for errors
- Ensure you're running from a web server (not file://)
- Verify internet connection for CesiumJS and map tiles

**Q: GPX files won't upload**
- Ensure files have `.gpx` extension
- Check file size (max 50MB)
- Verify GPX format is valid XML

**Q: Tracks appear underground**
- Disable "Clamp to Ground" option
- Check GPX elevation data quality
- Try toggling terrain on/off

**Q: Performance issues**
- Reduce number of loaded tracks
- Close analysis panel when not needed
- Use Chrome for best WebGL performance

### File Format Issues

If your GPX files don't load properly:
1. Check the file is valid XML
2. Ensure it contains `<trk>` or `<rte>` elements
3. Verify coordinate format (decimal degrees)
4. Check for missing elevation data

## 📝 License

This project is open source and available under the MIT License.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 🙏 Acknowledgments

- **CesiumJS**: Amazing 3D globe and map engine
- **Chart.js**: Beautiful and responsive charts
- **Tailwind CSS**: Utility-first CSS framework
- **OpenStreetMap**: Community-driven map data
- **USGS**: Topographic map tiles

---

**Happy Hiking!** 🥾⛰️

*Explore your adventures in stunning 3D and gain insights into your hiking performance.*