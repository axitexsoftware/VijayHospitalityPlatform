(function(){
'use strict';
var open=document.getElementById('chat-open'),box=document.getElementById('chat'),log=document.getElementById('chat-log'),form=document.getElementById('chat-form'),inp=document.getElementById('chat-in'),language=document.getElementById('chat-language');
if(!open||!box||!form||!inp||!log)return;
var csrf=document.querySelector('meta[name=csrf]'),busy=false,started=false,historyReady=false,voiceReply=false,lastUserText='',assistantName=box.dataset.assistantName||'VIRA',hotelName=box.dataset.hotelName||'Vijay Hospitality';
var voiceEnabled=box.dataset.voiceEnabled==='true',ttsEnabled=box.dataset.ttsEnabled==='true',defaultSpeechLang=box.dataset.speechLang||'en-IN';
var status=document.getElementById('chat-voice-status'),mic=document.getElementById('chat-mic'),speak=document.getElementById('chat-speak'),pause=document.getElementById('chat-pause'),stop=document.getElementById('chat-stop'),mute=document.getElementById('chat-mute'),autoSpeakControl=document.getElementById('chat-auto-speak');
var Recognition=window.SpeechRecognition||window.webkitSpeechRecognition,recognition=null,synth=window.speechSynthesis,lastSpoken='',muted=false;
var ttsAvailable=Boolean(ttsEnabled&&synth&&typeof synth.speak==='function'&&typeof synth.cancel==='function'&&typeof window.SpeechSynthesisUtterance==='function');
var autoSpeechPreference=null,autoSpeak=false;
try{autoSpeechPreference=localStorage.getItem('vijay-chat-auto-speak');autoSpeak=autoSpeechPreference==='1'}catch(e){}
try{var saved=localStorage.getItem('vijay-chat-language');if(language&&['auto','en','hi'].indexOf(saved)!==-1)language.value=saved}catch(e){}
function isHindiText(text){return /[\u0900-\u097f]|\b(haan|han|nahi|nahin|ji|kripya|chahiye|bataye|kijiye|hai|mein|mera|meri|kitne|kitna|kal|aaj|kamra|kamre|bachche|vyask)\b/i.test(text||'')}
function isHindi(){return language&&language.value==='hi'}
function words(en,hi){return isHindi()||(language&&language.value==='auto'&&isHindiText(lastUserText))?hi:en}
function setStatus(text,state){if(!status)return;status.textContent=text;status.dataset.state=state||''}
function setAutoSpeak(enabled,persist){
 autoSpeak=Boolean(enabled)&&ttsAvailable;
 if(autoSpeakControl)autoSpeakControl.checked=autoSpeak;
 if(persist){autoSpeechPreference=autoSpeak?'1':'0';try{localStorage.setItem('vijay-chat-auto-speak',autoSpeechPreference)}catch(e){}}
 if(!autoSpeak&&synth&&typeof synth.cancel==='function')synth.cancel()
}
function setMessage(item,text,createdAt){
 if(item.replaceChildren)item.replaceChildren();else while(item.firstChild)item.removeChild(item.firstChild);
 var content=document.createElement('span');content.className='cm-text';content.textContent=text;item.appendChild(content);
 var time=document.createElement('time');time.className='cm-time';time.textContent=createdAt?createdAt.slice(11,16):new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});item.appendChild(time)
 if(item.classList.contains('b')&&text){lastSpoken=text;if(speak)speak.disabled=!ttsAvailable}
 if(item.classList.contains('u')&&text)lastUserText=text
}
function add(text,kind,createdAt){
 var item=document.createElement('div');item.className='cm '+kind;setMessage(item,text,createdAt);log.appendChild(item);log.scrollTop=log.scrollHeight;
 if(kind==='b'&&text){lastSpoken=text;if(speak)speak.disabled=!ttsAvailable}
 return item
}
function safeRoomImage(path){
 if(typeof path!=='string'||!path||path.indexOf('\\')!==-1)return '';
 path=path.replace(/^\/?static\//,'');
 var parts=path.split('/');
 if(path.charAt(0)==='/'||parts.indexOf('..')!==-1||/^[a-z][a-z0-9+.-]*:/i.test(path))return '';
 return '/static/'+parts.map(function(part){return encodeURIComponent(part)}).join('/')
}
function roomPhotoFallback(media){
 if(media.classList.contains('is-placeholder'))return;
 media.classList.add('is-placeholder');
 if(media.replaceChildren)media.replaceChildren();else while(media.firstChild)media.removeChild(media.firstChild);
 var label=document.createElement('span');label.textContent=words('Room photo unavailable','कमरे की तस्वीर उपलब्ध नहीं है');media.appendChild(label)
}
function addRoomCards(message,rooms,availableCount){
 if(!Array.isArray(rooms)||!rooms.length)return;
 var cards=document.createElement('div');cards.className='vira-room-cards';cards.setAttribute('aria-label',words('Available rooms','उपलब्ध कमरे'));message.classList.add('has-room-cards');
 var count=document.createElement('p');count.className='vira-room-card-count';count.textContent=(availableCount||rooms.length)+' '+words('room option(s) available','कमरे उपलब्ध');cards.appendChild(count);
 var money=new Intl.NumberFormat(undefined,{style:'currency',currency:'INR',maximumFractionDigits:2});
 rooms.forEach(function(room){
  if(!room||!room.room_id)return;
  var card=document.createElement('article');card.className='vira-room-card';
  var media=document.createElement('div');media.className='vira-room-card-media';
  var photos=Array.isArray(room.photos)?room.photos.slice(0,1):[];
  photos.forEach(function(photo){
   var src=safeRoomImage(photo&&photo.path);if(!src)return;
   var image=document.createElement('img');image.src=src;image.alt=photo.alt||room.category||words('Room photo','कमरे की तस्वीर');image.loading='lazy';image.onerror=function(){roomPhotoFallback(media)};media.appendChild(image)
  });
  if(!media.childElementCount)roomPhotoFallback(media);
  card.appendChild(media);
  var body=document.createElement('div');body.className='vira-room-card-body';
  var heading=document.createElement('h4');heading.textContent=(room.property||'')+' · '+(room.category||words('Room','कमरा'));body.appendChild(heading);
  var label=document.createElement('p');label.className='vira-room-card-label';label.textContent=(room.ac?words('AC','एसी'):words('Non-AC','नॉन-एसी'))+' · '+words('Room ','कमरा ')+(room.room_number||'');body.appendChild(label);
  if(room.description){var description=document.createElement('p');description.className='vira-room-card-description';description.textContent=room.description;body.appendChild(description)}
  var capacity=document.createElement('p');capacity.textContent=words('Up to ','अधिकतम ')+(room.max_occupancy||((room.max_adults||0)+(room.max_children||0)))+words(' guests',' अतिथि');body.appendChild(capacity);
  if(Array.isArray(room.amenities)&&room.amenities.length){var amenities=document.createElement('p');amenities.className='vira-room-card-amenities';amenities.textContent=room.amenities.join(' · ');body.appendChild(amenities)}
  var price=document.createElement('p');price.className='vira-room-card-price';price.textContent=money.format(room.price_per_night_rupees||0)+words(' / night',' / रात')+' · '+room.nights+' '+words('nights','रातें');body.appendChild(price);
  var tax=document.createElement('p');tax.className='vira-room-card-tax';tax.textContent=words('Taxes: ','कर: ')+money.format(room.tax_rupees||0);body.appendChild(tax);
  var total=document.createElement('p');total.className='vira-room-card-total';total.textContent=words('Total including tax: ','कर सहित कुल: ')+money.format(room.total_rupees||0);body.appendChild(total);
  var button=document.createElement('button');button.type='button';button.className='vira-room-card-select';button.textContent=words('Select this room','यह कमरा चुनें');button.addEventListener('click',function(){inp.value=words('Room ','कमरा ')+(room.room_number||'');submitChat()});body.appendChild(button);
  card.appendChild(body);cards.appendChild(card)
 });
 if(cards.childElementCount){var time=message.querySelector('.cm-time');message.insertBefore(cards,time||null)}
}
function addBookingSummary(message,summary){
 if(!summary||!summary.total_paise)return;
 var summaryHindi=words('Review your stay','बुकिंग का सारांश')==='बुकिंग का सारांश';
 var card=document.createElement('section');card.className='vira-booking-summary';card.setAttribute('aria-label',words('Booking summary','बुकिंग का सारांश'));message.classList.add('has-booking-summary');
 var heading=document.createElement('h4');heading.textContent=words('Review your stay','बुकिंग का सारांश');card.appendChild(heading);
 var details=document.createElement('dl'),currency=new Intl.NumberFormat(summaryHindi?'hi-IN':'en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
 function row(label,value,extra){var term=document.createElement('dt');term.textContent=label;var description=document.createElement('dd');description.textContent=value;if(extra){term.className=extra;description.className=extra}details.appendChild(term);details.appendChild(description)}
 function dateLabel(value){
  var match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value||'');
  if(!match||!window.Intl||!Intl.DateTimeFormat)return value||'';
  return new Intl.DateTimeFormat(summaryHindi?'hi-IN':'en-IN',{day:'numeric',month:'short',year:'numeric'}).format(new Date(Number(match[1]),Number(match[2])-1,Number(match[3])))
 }
 row(words('Property','संपत्ति'),summary.property||'');
 row(words('Room','कमरा'),(summary.category||'')+' · '+(summary.room_number||''));
 row(words('Stay','ठहरने की तारीखें'),dateLabel(summary.check_in)+' – '+dateLabel(summary.check_out));
 row(words('Guests','अतिथि'),summary.adults+' '+words('adults','वयस्क')+', '+summary.children+' '+words('children','बच्चे'));
 row(words('Room charges','कमरे का शुल्क'),currency.format((summary.room_total_paise||0)/100));
 row(words('Taxes','कर'),currency.format((summary.tax_paise||0)/100));
 row(words('Total','कुल'),currency.format(summary.total_paise/100),'vira-booking-summary-total');
 row(words('Payment','भुगतान'),words('Pay at Hotel','होटल में भुगतान'));
 card.appendChild(details);
 var time=message.querySelector('.cm-time');message.insertBefore(card,time||null)
}
function welcome(){
 if(started)return;started=true;
 var en='Namaste! Welcome to '+hotelName+'. I am '+assistantName+', your virtual receptionist. I can help check live room availability and guide you through a Pay at Hotel reservation. How may I help you?';
 var hi='नमस्ते! '+hotelName+' में आपका स्वागत है। मैं '+assistantName+', आपकी वर्चुअल रिसेप्शनिस्ट हूँ। मैं कमरे की उपलब्धता देखने और Pay at Hotel बुकिंग में मदद कर सकती हूँ। मैं आपकी कैसे सहायता करूँ?';
 add(words(en,hi),'b')
}
function loadHistory(){
 fetch('/api/chat').then(function(response){if(!response.ok)throw new Error('history unavailable');return response.json()})
 .then(function(data){(data.messages||[]).forEach(function(message){add(message.content,message.role==='user'?'u':'b',message.created_at)});if(data.messages&&data.messages.length)started=true})
 .catch(function(){setStatus(words('Past messages could not be restored. You can still start a conversation.','पुराने संदेश नहीं लौट सके। आप नई बातचीत शुरू कर सकते हैं।'),'error')})
 .finally(function(){historyReady=true;if(box.classList.contains('open'))welcome();inp.disabled=false;log.scrollTop=log.scrollHeight})
}
function getSpeechLang(text){
 if(language&&language.value==='hi')return 'hi-IN';
 if(language&&language.value==='en')return 'en-IN';
 if(isHindiText(text))return 'hi-IN';
 if((text||'').trim())return 'en-IN';
 if(navigator.language&&navigator.language.toLowerCase().indexOf('hi')===0)return 'hi-IN';
 return defaultSpeechLang
}
function submitChat(){
 if(typeof form.requestSubmit==='function'){form.requestSubmit();return}
 var submitEvent;
 if(typeof window.Event==='function')submitEvent=new window.Event('submit',{bubbles:true,cancelable:true});
 else{submitEvent=document.createEvent('Event');submitEvent.initEvent('submit',true,true)}
 form.dispatchEvent(submitEvent)
}
function updateLanguageUI(){
 inp.placeholder=words('Type your message','अपना संदेश लिखें');inp.setAttribute('aria-label',words('Your message','आपका संदेश'));
 open.setAttribute('aria-label',words('Chat with '+assistantName,assistantName+' से बात करें'));
 var launcher=open.querySelector('[data-chat-open-label]');if(launcher)launcher.textContent=words('Chat with '+assistantName,assistantName+' से बात करें');
 var title=document.querySelector('[data-chat-title]'),subtitle=document.querySelector('[data-chat-subtitle]'),languageLabel=document.querySelector('[data-chat-language-label]');
 if(title)title.textContent=assistantName+' · '+hotelName;
 if(subtitle)subtitle.textContent=words('Your Personal Hotel Receptionist · English / हिंदी','आपकी व्यक्तिगत होटल रिसेप्शनिस्ट · English / हिंदी');
 if(languageLabel)languageLabel.textContent=words('Chat language','चैट की भाषा');
 var autoLabel=document.querySelector('[data-auto-speak-label]');if(autoLabel)autoLabel.textContent=words('Auto speak','अपने-आप बोलें');
 form.querySelector('button').textContent=words('Send','भेजें');
 if(mic){mic.setAttribute('aria-label',words('Start voice input','आवाज़ से संदेश बोलें'));var label=mic.querySelector('[data-voice-mic-label]');if(label)label.textContent=words('Speak','बोलें')}
 document.querySelectorAll('[data-chat-prompt]').forEach(function(button){button.textContent=isHindi()?button.dataset.hi:button.dataset.en})
}
function toggle(){box.classList.toggle('open');open.setAttribute('aria-expanded',box.classList.contains('open'));if(box.classList.contains('open')){if(historyReady)welcome();inp.focus()}}
open.addEventListener('click',toggle);
var close=document.getElementById('chat-close');if(close)close.addEventListener('click',toggle);
document.querySelectorAll('[data-open-chat]').forEach(function(button){button.addEventListener('click',function(){if(!box.classList.contains('open'))toggle()})});
if(language)language.addEventListener('change',function(){try{localStorage.setItem('vijay-chat-language',language.value)}catch(e){}updateLanguageUI()});
document.querySelectorAll('[data-chat-prompt]').forEach(function(button){button.addEventListener('click',function(){if(busy)return;inp.value=isHindi()?button.dataset.hi:button.dataset.en;submitChat()})});
function secureSpeechContext(){return window.isSecureContext===true||location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'}
function initRecognition(){
 if(!voiceEnabled){if(mic)mic.disabled=true;setStatus(words('Voice input is disabled. Text chat is available.','आवाज़ इनपुट बंद है। टेक्स्ट चैट उपलब्ध है।'));return}
 if(typeof Recognition!=='function'){if(mic)mic.disabled=true;setStatus(words('Voice input is not supported by this browser. Text chat is available.','इस ब्राउज़र में आवाज़ इनपुट उपलब्ध नहीं है। टेक्स्ट चैट उपलब्ध है।'));return}
 if(!secureSpeechContext()){if(mic)mic.disabled=true;setStatus(words('Voice input requires a secure page. Text chat is available.','आवाज़ इनपुट के लिए सुरक्षित पेज चाहिए। टेक्स्ट चैट उपलब्ध है।'));return}
 try{recognition=new Recognition()}catch(e){if(mic)mic.disabled=true;setStatus(words('Voice input could not be initialized. Text chat is available.','आवाज़ इनपुट शुरू नहीं हो सका। टेक्स्ट चैट उपलब्ध है।'),'error');return}
 recognition.interimResults=false;recognition.continuous=false;recognition.maxAlternatives=1;
 recognition.onstart=function(){if(mic){mic.setAttribute('aria-pressed','true');mic.disabled=false}setStatus(words('Listening…','सुन रही हूँ…'),'listening')};
 recognition.onresult=function(event){
  var transcript=event.results&&event.results[0]&&event.results[0][0]?event.results[0][0].transcript.trim():'';
  if(!transcript){voiceReply=false;setStatus(words('No speech was recognised. Please try again or type your message.','आवाज़ समझ में नहीं आई। फिर बोलें या संदेश लिखें।'),'error');return}
  inp.value=transcript;setStatus(words('Recognised. Sending…','समझ गई। संदेश भेज रही हूँ…'),'');submitChat()
 };
 recognition.onerror=function(event){
  var errors={'not-allowed':words('Microphone permission was denied. Allow microphone access or use text chat.','माइक्रोफ़ोन की अनुमति नहीं मिली। अनुमति दें या टेक्स्ट चैट का उपयोग करें।'),'service-not-allowed':words('Speech recognition is blocked by this browser. Use text chat.','इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। टेक्स्ट चैट का उपयोग करें।'),'audio-capture':words('No microphone was found. Use text chat instead.','माइक्रोफ़ोन नहीं मिला। टेक्स्ट चैट का उपयोग करें।'),'no-speech':words('No speech was recognised. Please try again or type your message.','आवाज़ समझ में नहीं आई। फिर बोलें या संदेश लिखें।'),'network':words('Speech recognition network error. Please try again or type your message.','आवाज़ पहचान में नेटवर्क समस्या है। फिर कोशिश करें या संदेश लिखें。'),'language-not-supported':words('This speech language is not supported. Choose another chat language or type your message.','यह आवाज़ की भाषा समर्थित नहीं है। दूसरी भाषा चुनें या संदेश लिखें।')};
  voiceReply=false;setStatus(errors[event.error]||words('Voice input failed. Please try again or type your message.','आवाज़ इनपुट विफल हुआ। फिर कोशिश करें या संदेश लिखें।'),'error')
 };
 recognition.onend=function(){if(mic)mic.setAttribute('aria-pressed','false');if(status&&status.dataset.state==='listening')setStatus(words('Ready for voice input.','आवाज़ के लिए तैयार।'),'')}
}
initRecognition();
if(!ttsAvailable){
 var speechFallback=ttsEnabled?words('Spoken responses are not supported by this browser; you can read the replies.','इस ब्राउज़र में बोले गए जवाब उपलब्ध नहीं हैं; आप लिखे हुए जवाब पढ़ सकते हैं।'):words('Spoken responses are disabled; you can read the replies.','बोले गए जवाब बंद हैं; आप लिखे हुए जवाब पढ़ सकते हैं।');
 var voiceFallback=status?status.textContent:'';
 setStatus(voiceFallback?voiceFallback+' '+speechFallback:speechFallback,status?status.dataset.state:'')
}
setAutoSpeak(autoSpeak,false);
if(autoSpeakControl){autoSpeakControl.disabled=!ttsAvailable;autoSpeakControl.addEventListener('change',function(){setAutoSpeak(autoSpeakControl.checked,true)})}
if(mic)mic.addEventListener('click',function(){
 if(!voiceEnabled){setStatus(words('Voice input is disabled. Please type your message.','आवाज़ इनपुट बंद है। कृपया संदेश लिखें।'),'error');return}
 if(!Recognition||!secureSpeechContext()){setStatus(words('Voice input is not supported here. Use text chat or open this page in a secure browser.','यहाँ आवाज़ इनपुट उपलब्ध नहीं है। टेक्स्ट चैट या सुरक्षित ब्राउज़र का उपयोग करें।'),'error');return}
 if(!recognition)initRecognition();
 if(!recognition)return;
 if(mic.getAttribute('aria-pressed')==='true'){recognition.stop();return}
 if(autoSpeechPreference===null&&ttsAvailable)setAutoSpeak(true,true);
 if(synth&&typeof synth.cancel==='function')synth.cancel();
 try{recognition.lang=getSpeechLang(lastUserText||inp.value);voiceReply=true;recognition.start()}catch(e){voiceReply=false;setStatus(words('Voice input could not start. Check microphone permission or type your message.','आवाज़ इनपुट शुरू नहीं हुआ। माइक्रोफ़ोन अनुमति जाँचें या संदेश लिखें।'),'error')}
});
function playLatest(){
 if(!ttsEnabled){setStatus(words('Spoken responses are disabled. You can read the chat response.','बोले गए जवाब बंद हैं। चैट में जवाब पढ़ें।'),'error');return}
 if(!ttsAvailable){setStatus(words('Speech playback is not supported by this browser. You can read the chat response.','इस ब्राउज़र में आवाज़ चलाना समर्थित नहीं है। चैट में जवाब पढ़ें।'),'error');return}
 if(!lastSpoken){setStatus(words('There is no response to play yet.','चलाने के लिए अभी कोई जवाब नहीं है।'),'');return}
 if(typeof synth.cancel==='function')synth.cancel();var utterance=new window.SpeechSynthesisUtterance(lastSpoken),locale=getSpeechLang(lastSpoken);
 utterance.lang=locale;utterance.volume=muted?0:1;
 var available=typeof synth.getVoices==='function'?synth.getVoices():[],voice=null,languagePrefix=locale.slice(0,2).toLowerCase();
 for(var i=0;i<available.length;i++){var candidate=available[i],candidateLanguage=(candidate.lang||'').toLowerCase();if(candidateLanguage===locale.toLowerCase()){voice=candidate;break}if(!voice&&candidateLanguage.indexOf(languagePrefix)===0)voice=candidate}
 if(voice)utterance.voice=voice;
 utterance.onerror=function(){setStatus(words('Speech playback failed. You can read the chat response.','आवाज़ नहीं चल पाई। चैट में जवाब पढ़ें।'),'error')};
 utterance.onend=function(){if(!muted)setStatus(words('Response finished.','जवाब पूरा हुआ।'),'')};
 setStatus(muted?words('Speech muted.','आवाज़ बंद है।'):words('Speaking…','बोल रही हूँ…'),'');
 try{synth.speak(utterance)}catch(e){setStatus(words('Speech playback failed. You can read the chat response.','आवाज़ नहीं चल पाई। चैट में जवाब पढ़ें।'),'error')}
}
if(speak){speak.disabled=!ttsAvailable;speak.addEventListener('click',playLatest)}
if(pause)pause.disabled=!(ttsAvailable&&typeof synth.pause==='function'&&typeof synth.resume==='function');if(stop)stop.disabled=!(ttsAvailable&&typeof synth.cancel==='function');if(mute)mute.disabled=!ttsAvailable;
if(pause)pause.addEventListener('click',function(){if(!synth)return;if(synth.speaking&&!synth.paused){synth.pause();setStatus(words('Speech paused. Press again to resume.','आवाज़ रोक दी गई। जारी रखने के लिए फिर दबाएँ।'), '');pause.textContent='▶'}else if(synth.paused){synth.resume();setStatus(words('Speaking…','बोल रही हूँ…'),'');pause.textContent='Ⅱ'}});
if(stop)stop.addEventListener('click',function(){if(synth)synth.cancel();setStatus(words('Speech stopped.','आवाज़ बंद कर दी गई।'),'');if(pause)pause.textContent='Ⅱ'});
if(mute)mute.addEventListener('click',function(){muted=!muted;mute.setAttribute('aria-pressed',String(muted));mute.setAttribute('aria-label',muted?words('Unmute speech','आवाज़ चालू करें'):words('Mute speech','आवाज़ बंद करें'));mute.textContent=muted?'🔇':'🔊';if(muted&&synth)synth.cancel();setStatus(muted?words('Speech muted.','आवाज़ बंद है।'):words('Speech unmuted.','आवाज़ चालू है।'),'')});
updateLanguageUI();inp.disabled=true;loadHistory();
form.addEventListener('submit',function(event){
 event.preventDefault();var message=inp.value.trim();if(!message||busy)return;
 inp.value='';add(message,'u');busy=true;var typing=add(words('Thinking…','सोच रही हूँ…'),'b');var sendButton=form.querySelector('button');if(sendButton)sendButton.disabled=true;
 fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf?csrf.content:''},body:JSON.stringify({message:message,language:language?language.value:'auto'})})
 .then(function(response){return response.json().then(function(data){return{ok:response.ok,data:data}})})
 .then(function(result){
  var data=result.data||{},reply=data.reply||data.error||words('Sorry, something went wrong. Please try again.','क्षमा करें, कुछ समस्या हुई। कृपया फिर प्रयास करें।');
  setMessage(typing,reply);
  if(data.booking||data.link){var link=document.createElement('a'),target=data.booking?'/booking/'+encodeURIComponent(data.booking):data.link;if(typeof target==='string'&&target.charAt(0)==='/'){link.href=target;link.textContent=data.booking?words('View booking ','बुकिंग देखें ')+data.booking:words('Continue','आगे बढ़ें');link.style.display='block';link.style.marginTop='6px';typing.insertBefore(link,typing.querySelector('.cm-time'))}}
  addBookingSummary(typing,data.booking_summary);
  addRoomCards(typing,data.rooms,data.available_count);
  if(!result.ok)setStatus(words('The request could not be completed. Please try again.','अनुरोध पूरा नहीं हुआ। फिर कोशिश करें।'),'error');else if(muted)setStatus(words('Speech muted.','आवाज़ बंद है।'),'')
 })
 .catch(function(){voiceReply=false;setMessage(typing,words('Connection problem. Please try again.','कनेक्शन में समस्या है। कृपया फिर प्रयास करें।'));setStatus(words('Connection problem. Text chat is still available.','कनेक्शन में समस्या है। टेक्स्ट चैट उपलब्ध है।'),'error')})
 .finally(function(){busy=false;if(sendButton)sendButton.disabled=false;log.scrollTop=log.scrollHeight;if(voiceReply)voiceReply=false;if(autoSpeak)playLatest()})
});
})();
