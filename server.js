const express = require('express');
const cors = require('cors');
const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Configuration for the Equation Control
// Gd = Tmin + (n * tv)
const CONFIG = {
    T_MIN: 10,   // Minimum green time in seconds
    T_V: 2       // Time per vehicle in seconds
};

/**
 * API Endpoint to calculate traffic timing based on density
 * Request body: { vehicleCount: number }
 * Returns: { greenDuration: number }
 */
app.post('/api/timing', (req, res) => {
    const { vehicleCount } = req.body;
    
    // Validate input
    const n = parseInt(vehicleCount) || 0;
    
    // Execute Equation: Gd = Tmin + (n * tv)
    const greenDuration = CONFIG.T_MIN + (n * CONFIG.T_V);
    
    console.log(`Calculating timing for density ${n}: ${greenDuration}s`);
    
    res.json({
        success: true,
        vehicleCount: n,
        greenDuration: greenDuration,
        equation: `Gd = ${CONFIG.T_MIN} + (${n} * ${CONFIG.T_V})`
    });
});

app.listen(PORT, () => {
    console.log(`Traffic Control Backend running at http://localhost:${PORT}`);
    console.log(`Equation parameters: T_min=${CONFIG.T_MIN}s, T_v=${CONFIG.T_V}s`);
});
