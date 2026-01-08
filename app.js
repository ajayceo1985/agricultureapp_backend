require('dotenv').config()
const cron = require("node-cron");
var createError = require('http-errors');
var express = require('express');
// const http = require("http");

 
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var expressLayouts = require('express-ejs-layouts')
var fileupload = require('express-fileupload');
var session = require('express-session')
const flash = require("express-flash");
const adminRouter = require('./routes/admin');
const apiRouter = require('./routes/api.js');
const { Server } = require('http');

const PORT = process.env.PORT;
var app = express();
const server = require("http").createServer(app);
const io = require("socket.io")(server);

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(expressLayouts);
app.set('layout', 'layout/layout');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use(fileupload());
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));
app.use((req, res, next) => {
  res.locals.session = req.session;
  next();
});

app.use(flash());
app.use((req, res, next) => {
  res.locals.title = '';
  if (req.session && req.session.admin) {
      res.locals.adminData = req.session.admin;
  }
  next();
});

app.use('/api', apiRouter);  
     
app.use('/admin', adminRouter);

app.use(function(req, res, next) {
  next(createError(404));
});

// Set up socket.io
require("./sockets/socket.js")(io);
require("./controller/apiController/homeController.js"); 

app.use(function(err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  res.status(err.status || 500);
  res.render('error');
});

server.listen(PORT, () => {
  console.log(`Server listening on PORT ${PORT}`);
});



module.exports = app;
