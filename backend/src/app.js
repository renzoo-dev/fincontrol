const express = require('express');
const requestLogger = require('./middlewares/requestLogger');
const notFoundHandler = require('./middlewares/notFoundHandler');
const errorHandler = require('./middlewares/errorHandler');
const routes = require('./routes');

const app = express();

app.use(requestLogger);
app.use(express.json());

app.use(routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
