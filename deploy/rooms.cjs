'use strict';

// jam rooms: mailboxes that pass each invite and its reply between two browsers under a short code. they live in memory and end with the process.
const {randomBytes,randomInt}=require('node:crypto');
const settings=require('#settings');

// letters that are not mistaken for each other.
const letters='ABCDEFGHJKMNPQRSTUVWXYZ';

// an error the server answers with its own status.
const refusal=(status,message)=>Object.assign(new Error(message),{status});

const new_code=()=>Array.from({length:settings.room_code_length},()=>letters[randomInt(letters.length)]).join('');

function make_rooms({life=settings.room_life_ms,most=settings.most_rooms,patience=settings.room_patience_ms,now=Date.now}={}) {
  // two names for each mailbox: `box` is secret and reads it, and its address, a room's code or a guest's, is what others write to.
  const boxes=new Map(), addresses=new Map();

  // forget the mailboxes nobody has used for a while.
  function close_unused() {
    for(const [box,{seen}] of boxes) {
      if (now()-seen>life) {
        close_box(box);
      }
    }
  }

  function open_box(address,room) {
    close_unused();

    if (boxes.size>=most) {
      throw refusal(503,'The server is full. Try again later.');
    }

    const box=randomBytes(18).toString('hex');
    const mail={box,address,room,seen:now(),messages:[],wake:null};
    boxes.set(box,mail);
    addresses.set(address,mail);
    return mail;
  }

  function close_box(box) {
    const mail=boxes.get(box);

    if (!mail) {
      return;
    }

    boxes.delete(box);
    addresses.delete(mail.address);
    mail.wake?.();
  }

  // the mailbox of whoever knows its secret name.
  function own_box(box) {
    const mail=typeof box==='string' && boxes.get(box);

    if (!mail) {
      throw refusal(404,'That room has ended.');
    }

    mail.seen=now();
    return mail;
  }

  function put(address,message) {
    const mail=typeof address==='string' && addresses.get(address);

    if (!mail) {
      throw refusal(404,'There is no room with that code.');
    }

    if (mail.messages.length>=settings.most_messages) {
      throw refusal(429,'The room is busy. Try again.');
    }

    mail.messages.push(message);
    mail.wake?.();
  }

  // resolves when a message arrives, or after a while without one.
  const mail_or_patience=mail=>new Promise(done=>{
    const timer=setTimeout(done,patience);

    mail.wake=()=>{
      clearTimeout(timer);
      mail.wake=null;
      done();
    };
  });

  // what a browser can ask for, by the name in the address.
  return {
    // a host opens a room and gets its code.
    open() {
      let address=new_code();

      while(addresses.has(address)) {
        address=new_code();
      }

      return {box:open_box(address,true).box,code:address};
    },

    // a guest asks to be let in to the room with a code.
    knock({code:to}) {
      if (!addresses.get(to)?.room) {
        throw refusal(404,'There is no room with that code.');
      }

      const mail=open_box(randomBytes(12).toString('hex'),false);
      put(to,{knock:mail.address});
      return {box:mail.box};
    },

    post({box,to,text}) {
      const from=own_box(box).address;

      if (typeof text!=='string' || text.length>settings.longest_message) {
        throw refusal(413,'That message is too long.');
      }

      put(to,{from,text});
      return {};
    },

    // answers when there is mail, or empty after a while.
    async wait({box}) {
      const mail=own_box(box);
      mail.wake?.();

      if (!mail.messages.length) {
        await mail_or_patience(mail);
      }

      return {messages:mail.messages.splice(0)};
    },

    close({box}) {
      close_box(box);
      return {};
    }
  };
}

module.exports={make_rooms};
