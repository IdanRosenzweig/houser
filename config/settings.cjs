'use strict';

// the values that running and deploying houser depend on, in one place.
module.exports={
  // the server starts here, and tries the next ports up to the last when nobody asked for one of their own.
  first_port:8080,
  last_port:8100,
  // only this computer, or every network it is on.
  local_address:'127.0.0.1',
  any_address:'0.0.0.0',
  // jam rooms: how long an unused one is kept, how many there are, and how long a browser waits for mail before it asks again.
  room_life_ms:6*3600e3,
  most_rooms:500,
  room_patience_ms:25000,
  room_code_length:6,
  most_messages:40,
  longest_message:60000,
  longest_request:70000,
  // the largest file cloudflare pages takes.
  largest_site_file:25*1024*1024,
  // what the builds are called, in dist.
  standalone_name:'houser.html',
  site_name:'site'
};
