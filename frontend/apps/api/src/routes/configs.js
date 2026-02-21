import { Router } from 'express';
import fs from 'fs';
import path from 'path';

const router = Router();

// Config directory — mapped via Docker volume or relative in dev
const CONFIG_DIR = process.env.CONFIG_DIR || path.resolve('config');

/**
 * GET /configs
 * List all available tenant config files with their empresa name.
 * Returns: [{ filename, empresa, sector }]
 */
router.get('/', (req, res) => {
  try {
    if (!fs.existsSync(CONFIG_DIR)) {
      return res.status(500).json({ error: 'Config directory not found' });
    }

    const files = fs.readdirSync(CONFIG_DIR).filter((f) => f.endsWith('.json'));
    const configs = [];

    for (const file of files) {
      try {
        const content = JSON.parse(
          fs.readFileSync(path.join(CONFIG_DIR, file), 'utf-8')
        );
        configs.push({
          filename: file,
          path: `config/${file}`,
          empresa: content.empresa || content.empresa?.nombre || file,
          sector: content.sector || '',
        });
      } catch {
        // Skip malformed files
      }
    }

    res.json(configs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read config directory' });
  }
});

/**
 * GET /configs/:filename
 * Return the full content of a specific config file.
 */
router.get('/:filename', (req, res) => {
  try {
    const { filename } = req.params;

    // Security: only allow .json files, no path traversal
    if (!filename.endsWith('.json') || filename.includes('..') || filename.includes('/')) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    const filePath = path.join(CONFIG_DIR, filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Config file not found' });
    }

    const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    res.json(content);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read config file' });
  }
});

export default router;
