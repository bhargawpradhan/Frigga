import * as environmentService from '../services/environmentService.js';

export async function list(req, res, next) {
  try {
    const result = await environmentService.listEnvironments(req.query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const environment = await environmentService.getEnvironmentById(req.params.id, {
      from: req.query.from,
      to: req.query.to
    });
    res.status(200).json({ environment });
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    const environment = await environmentService.createEnvironment(req.body, req.user.id);
    res.status(201).json({ environment });
  } catch (err) {
    next(err);
  }
}

export async function update(req, res, next) {
  try {
    const environment = await environmentService.updateEnvironment(req.params.id, req.body);
    res.status(200).json({ environment });
  } catch (err) {
    next(err);
  }
}
