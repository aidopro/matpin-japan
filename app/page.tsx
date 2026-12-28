import Home from './home'
import {chatGPTSignInPath,chatGPTSignOutPath} from './chatgpt-auth'

export default function Page() {
  return <Home loginURL={chatGPTSignInPath('/#community')} logoutURL={chatGPTSignOutPath('/')} />
}
