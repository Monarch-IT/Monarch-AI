import { useState, useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { Network } from '@capacitor/network'
import { cloudService } from './services/CloudService'
import VoiceAssistant from './components/VoiceAssistant'
import './App.css'

function App() {
    const [isOnline, setIsOnline] = useState(true)
    const [platform, setPlatform] = useState('web')

    useEffect(() => {
        // Detect platform
        setPlatform(Capacitor.getPlatform())

        // Monitor network status
        if (Capacitor.isNativePlatform()) {
            Network.addListener('networkStatusChange', status => {
                setIsOnline(status.connected)
            })

            // Get initial network status
            Network.getStatus().then(status => {
                setIsOnline(status.connected)
            })
        }

        // Connect to cloud service
        cloudService.connect()

        return () => {
            cloudService.disconnect()
        }
    }, [])

    return (
        <div className="app">
            <header className="app-header">
                <h1>Monarch AI</h1>
                <div className="status">
                    <span className={`status-indicator ${isOnline ? 'online' : 'offline'}`} />
                    <span>{isOnline ? 'Online' : 'Offline'}</span>
                    <span className="platform">{platform}</span>
                </div>
            </header>

            <main className="app-main">
                <VoiceAssistant />
            </main>

            <footer className="app-footer">
                <p>Monarch AI Mobile v1.0.0</p>
            </footer>
        </div>
    )
}

export default App
