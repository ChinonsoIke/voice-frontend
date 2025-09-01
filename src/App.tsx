import { useState, useEffect } from 'react'
import './App.css'
import type { Language } from './models';
import languagesData from './languages.json';

function App() {
  const [speakLanguage, setSpeakLanguage] = useState('')
  const [translateLanguage, setTranslateLanguage] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [recorder, setRecorder] = useState<MediaRecorder>()
  const [translatedText, setTranslatedText] = useState('')
  const [languages, setLanguages] = useState<Language[]>()
  const [stream, setStream] = useState<MediaStream>()

  useEffect(() => {
    const sortedLanguages = languagesData.sort((a, b) => a.name.localeCompare(b.name));
    setLanguages(sortedLanguages);
  }, []);

  const handleStartRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Audio recording is not supported on this browser. Please try another browser');
      return;
    }

    try {
      setTranslatedText('')
      const audioStream = await navigator.mediaDevices.getUserMedia({audio: true});
      setStream(audioStream)
      const mediaRecorder = new MediaRecorder(audioStream);
      setRecorder(mediaRecorder);
      const audioChunks :Blob[] = []

      mediaRecorder.ondataavailable = (event) => {
        // console.log('Audio chunk:', event.data);
        audioChunks.push(event.data)
      }

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, {type: 'audio/wav'})
        const file = new File([audioBlob], 'audio.wav', {type: 'audio/wav'})
        const formData = new FormData();
        formData.append('audio', file);
        formData.append('sourceLanguage', speakLanguage);
        formData.append('translationLanguage', translateLanguage);

        await translateStream(formData);
      }

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error :any) {
      console.error('Error accessing microphone:', error);
      if (error.name === 'NotAllowedError') {
        alert('Microphone permission denied. Please allow microphone access and try again.');
      } else if (error.name === 'NotFoundError') {
        alert('No microphone found on this device.');
      } else {
        alert('Unable to access microphone. Please check permissions and try again.');
      }
    }
  }

  const handleStopRecording = () => {
    recorder!.stop();
    setIsRecording(false);

    // Stop all tracks in the stream to release the microphone
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(undefined)
    }
  }

  // const translate = async (data :FormData) => {
  //   var res = await fetch(import.meta.env.VITE_BACKEND_BASE_URL + '/api/Voice/translate', {
  //     method: 'POST',
  //     body: data
  //   })
  //   const text :string= (await res.json()).text;
  //   setTranslatedText(text)
  //   // console.log(text)
  // }

  const translateStream = async (data :FormData) => {
    const response = await fetch(import.meta.env.VITE_BACKEND_BASE_URL + '/api/Voice/translate/stream', {
      method: 'POST',
      body: data
    })

    if(response.ok){
      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let text = ''

      while(true){
        const {done, value} = await reader.read();
        if(done) break;

        const chunk = decoder.decode(value, {stream: true});
        const cleanChunk = chunk.replace(/["\[\],]/g, '');
        text += cleanChunk;
        setTranslatedText(text);
      }
    }
  }

  const handleSwap = () => {
    const temp = speakLanguage
    setSpeakLanguage(translateLanguage)
    setTranslateLanguage(temp)
  }

  return (
    <div className='bg-gray-100 w-full h-full px-6 pt-8 pb-20'>
      <p className="text-4xl font-medium overline mb-8 text-blue-500">Translatr</p>
      <div className='flex items-center justify-start gap-2'>
        <div className='w-3/5'>
          <div className='flex gap-2 text-sm items-center mb-2'>
            <p className='text-blue-500 font-bold'>Speak In: </p>
            <select className='w-2/5 bg-blue-500 rounded p-1' value={speakLanguage} onChange={(e) => setSpeakLanguage(e.target.value)}>
              <option value="">Select</option>
              {languages?.map((language) => (
                <option key={language.code} value={language.code}>{language.name}</option>
              ))}
            </select>
          </div>
          <div className='flex gap-2 text-sm items-center'>
            <p className='text-blue-500 font-bold'>Translate To: </p>
            <select className='w-2/5 bg-blue-500 rounded p-1' value={translateLanguage} onChange={(e) => setTranslateLanguage(e.target.value)}>
              <option value="">Select</option>
              {languages?.map((language) => (
                <option key={language.code} value={language.code}>{language.name}</option>
              ))}
            </select>
          </div>
        </div>
        {speakLanguage && translateLanguage && <button onClick={handleSwap} className='border-blue-500 border p-2 rounded-full'>⇄</button>}
      </div>
      <div className='h-3/5 my-8 flex justify-center items-center overflow-auto'>
        {!translatedText && !isRecording && (!speakLanguage || !translateLanguage) && (<div>
          <p className='text-5xl text-blue-500 font-bold mb-2'>Welcome.</p>
          <p className='text-3xl text-blue-500'>Select your desired languages and click on Speak to start recording.</p>
        </div>)}
        {translatedText && <p className='text-blue-500 text-4xl'>{translatedText}</p>}
        {isRecording && (
          <div className="speaker-animation mt-4">
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
            <div className="bar"></div>
          </div>
        )}
      </div>
      <div className='flex justify-center'>
        {!isRecording && <button disabled={!speakLanguage && !translateLanguage} className='bg-blue-500 p-4 text-white text-lg rounded-full shadow-lg' onClick={handleStartRecording}>Speak</button>}
        {isRecording && <button className='bg-red-500 p-4 text-white text-lg rounded-full shadow-lg' onClick={handleStopRecording}>Stop</button>}
      </div>

    </div>
  )
}

export default App
