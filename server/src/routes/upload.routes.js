const express = require('express');
const auth = require('../middleware/auth');
const ctrl = require('../controllers/upload.controller');

const router = express.Router();

router.use(auth);
router.post('/image', ctrl.uploadImage);

module.exports = router;
