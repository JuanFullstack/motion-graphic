const express = require('express');
const ttsRoutes = require('./tts.routes');
const projectsRoutes = require('./projects.routes');
const scriptsRoutes = require('./scripts.routes');
const renderRoutes = require('./render.routes');

const router = express.Router();

router.use(ttsRoutes);
router.use(projectsRoutes);
router.use(scriptsRoutes);
router.use(renderRoutes);

module.exports = router;
