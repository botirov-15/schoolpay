module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Allow', 'POST');
  return res.status(410).json({
    error: 'Administrator qo‘shish funksiyasi vaqtincha o‘chirib qo‘yilgan.'
  });
};
