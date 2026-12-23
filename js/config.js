const firebaseConfig = {
    apiKey: "AIzaSyB9ru4RaYAHYUx26Na7P6fsXv9DeXwRu7w",
    authDomain: "kbs-scanner.firebaseapp.com",
    databaseURL: "https://kbs-scanner-default-rtdb.firebaseio.com/",
    projectId: "kbs-scanner",
    storageBucket: "kbs-scanner.appspot.com",
    messagingSenderId: "544181986234",
    appId: "1:544181986234:web:d797cd45ff81a2a52f738b"
};

let database = null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'korean-beautys-dispatch';

let orders = [];
let returnsList = [];
let historyList = [];
let workerName = "عامل المخزن";
let typingTimer;
let audioCtx = null;
let targetClearType = null;
