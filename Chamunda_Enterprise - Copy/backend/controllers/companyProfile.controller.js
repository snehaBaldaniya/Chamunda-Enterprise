const prisma = require('../utils/prisma');

// Get company profile (single record)
const getCompanyProfile = async (req, res) => {
  try {
    let profile = await prisma.companyProfile.findFirst();
    if (!profile) {
      // Return defaults so frontend can show form
      profile = {
        id: null,
        companyName: 'Chamunda Enterprise',
        address: '',
        city: '',
        state: '',
        pincode: '',
        gstin: '',
        termsAndConditions: '',
        fssaiLicenseNumber: '',
        customerCareMobile: '',
        customerCareEmail: '',
        createdAt: null,
        updatedAt: null
      };
    }
    res.json({
      success: true,
      data: profile
    });
  } catch (error) {
    console.error('Get company profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch company profile',
      error: error.message
    });
  }
};

// Create or update company profile (upsert single record)
const upsertCompanyProfile = async (req, res) => {
  try {
    const {
      companyName,
      address,
      city,
      state,
      pincode,
      gstin,
      termsAndConditions,
      fssaiLicenseNumber,
      customerCareMobile,
      customerCareEmail
    } = req.body;

    const existing = await prisma.companyProfile.findFirst();
    const data = {
      companyName: companyName || 'Chamunda Enterprise',
      address: address || '',
      city: city || '',
      state: state || '',
      pincode: pincode || '',
      gstin: gstin || null,
      termsAndConditions: termsAndConditions || null,
      fssaiLicenseNumber: fssaiLicenseNumber || null,
      customerCareMobile: customerCareMobile || null,
      customerCareEmail: customerCareEmail || null
    };

    const profile = existing
      ? await prisma.companyProfile.update({
          where: { id: existing.id },
          data
        })
      : await prisma.companyProfile.create({
          data
        });

    res.json({
      success: true,
      message: 'Company profile saved successfully',
      data: profile
    });
  } catch (error) {
    console.error('Upsert company profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save company profile',
      error: error.message
    });
  }
};

module.exports = {
  getCompanyProfile,
  upsertCompanyProfile
};
