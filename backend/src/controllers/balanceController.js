import { getExpenseBalances } from '../services/balanceService.js';
import { simplifyDebts } from '../services/settlementService.js';

export async function getBalances(req, res, next) {
  try {
    const data = await getExpenseBalances(req.group);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getSuggestions(req, res, next) {
  try {
    const data = await getExpenseBalances(req.group);
    res.json({ success: true, data: { ...data, suggestions: simplifyDebts(data.balances) } });
  } catch (error) {
    next(error);
  }
}
