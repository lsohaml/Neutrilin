function createSuggestionController(service) {
  return {
    async getSuggestions(req, res, next) {
      try {
        const result = await service.getTodaySuggestions(req.user.id, req.query.timeZone || 'UTC');
        return res.json({
          ...result,
          disclaimer:
            'AI suggestions are general wellness information, not medical advice. Consult a qualified clinician or registered dietitian for personalized care.',
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createSuggestionController };
