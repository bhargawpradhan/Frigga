import * as bookingService from '../services/bookingService.js';

export async function list(req, res, next) {
  try {
    const result = await bookingService.listBookings(req.query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    const booking = await bookingService.createBooking(req.body, req.user.id);
    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
}

export async function release(req, res, next) {
  try {
    const booking = await bookingService.releaseBooking(req.params.id, req.user);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
}

export async function cancel(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking(req.params.id, req.user);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
}
