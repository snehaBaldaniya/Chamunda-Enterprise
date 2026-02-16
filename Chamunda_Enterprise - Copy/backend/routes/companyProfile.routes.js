const express = require('express');
const { getCompanyProfile, upsertCompanyProfile } = require('../controllers/companyProfile.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(authenticate);

// Block EMPLOYEE role - only OWNER and ACCOUNTANT can access
router.use((req, res, next) => {
  if (req.user.role === 'EMPLOYEE') {
    return res.status(403).json({ message: 'Forbidden: Employees cannot access company profile' });
  }
  next();
});

router.get('/', getCompanyProfile);
router.put('/', authorize('OWNER'), upsertCompanyProfile);

module.exports = router;
