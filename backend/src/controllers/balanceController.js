import { getCurrentBalances } from '../services/balanceService.js';
import { simplifyDebts } from '../services/settlementService.js';
import { withGroupTransaction } from '../services/groupTransaction.js';

export async function getBalances(req, res, next) {
  try {
    const data = await withGroupTransaction(req.group._id, req.user._id, getCurrentBalances);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getSuggestions(req, res, next) {
  try {
    const data = await withGroupTransaction(req.group._id, req.user._id, getCurrentBalances);
    res.json({ success: true, data: { ...data, suggestions: simplifyDebts(data.balances) } });
  } catch (error) {
    next(error);
  }
}
