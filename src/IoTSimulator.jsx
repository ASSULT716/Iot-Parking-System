import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, Car, ShieldAlert, Clock, PhoneCall, X, Zap, Bluetooth } from 'lucide-react';

export default function IoTSimulator({ 
  reservationData, 
  parkingAddress = "제주특별자치도 제주시 북성로 13 (우진해장국 옆 공유주차면 #A-102)",
  terminalName,
  spotName
}) {
  // 💡 IoT 터미널 이름 및 주차면 번호 동적 결정 Logic
  // 1순위: reservationData 내 항목 -> 2순위: 개별 Prop -> 3순위: parkingAddress에서 #구역명 파싱
  const parsedSpotFromAddress = parkingAddress.match(/#[\w-]+/)?.[0] || '';
  
  const displaySpotName = reservationData?.spotName 
    || reservationData?.spotNumber 
    || spotName 
    || parsedSpotFromAddress 
    || '공유주차면';

  const displayTerminalName = reservationData?.terminalName 
    || terminalName 
    || (displaySpotName.startsWith('#') ? `IoT TERMINAL ${displaySpotName}` : `IoT TERMINAL #${displaySpotName}`);

  // IoT 가상 상태
  const [isVehicleDetected, setIsVehicleDetected] = useState(false);     // 초음파 센서
  const [isBluetoothConnected, setIsBluetoothConnected] = useState(false); // 예약자 블루투스 현재 연동 여부
  const [isAuthenticatedSession, setIsAuthenticatedSession] = useState(false); // 입차 후 블루투스 인증 성공 여부 (세션 유지용)
  const [isBuzzerActive, setIsBuzzerActive] = useState(false);            // 버저 울림 여부
  
  // 불법주차 타이머 & 112 신고 모달 상태
  const [illegalSeconds, setIllegalSeconds] = useState(0);
  const [showPoliceModal, setShowPoliceModal] = useState(false);
  const [hasClosedPoliceModal, setHasClosedPoliceModal] = useState(false); // 모달 재발생 방지 플래그

  // 플랫폼에서 내려온 모의 예약 데이터
  const mockReservation = reservationData || {
    reservedPlate: '171허 2251',
    isReserved: false,
    userName: '박훈희',
    timeSlot: '14:00 ~ 16:00'
  };

  // 웹 AudioContext를 이용한 가상 버저음 생성
  const audioCtxRef = useRef(null);
  const oscRef = useRef(null);

  const startBuzzer = () => {
    if (isBuzzerActive) return;
    try {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtxRef.current.createOscillator();
      const gain = audioCtxRef.current.createGain();
      osc.type = "sine";
      osc.frequency.value = 600;
      gain.gain.value = 0.08;   // 볼륨
      osc.connect(gain);
      gain.connect(audioCtxRef.current.destination);
      osc.start();
      oscRef.current = { osc, gain };
      setIsBuzzerActive(true);
    } catch (e) {
      console.log('Audio Blocked by browser');
    }
  };

  const stopBuzzer = () => {
    if (oscRef.current) {
      oscRef.current.osc.stop();
      oscRef.current.osc.disconnect();
      oscRef.current.gain.disconnect();
      oscRef.current = null;
    }
    setIsBuzzerActive(false);
  };

  // 입차 중 한 번이라도 BLE 연결 성공 시 세션 유지, 출차 시 세션 초기화
  useEffect(() => {
    if (!isVehicleDetected) {
      // 출차 시 인증 세션 초기화
      setIsAuthenticatedSession(false);
    } else if (mockReservation.isReserved && isBluetoothConnected) {
      // 차량이 있고 BLE가 한번이라도 연결되면 인증 완료 상태로 고정
      setIsAuthenticatedSession(true);
    }
  }, [isVehicleDetected, isBluetoothConnected, mockReservation.isReserved]);

  // 차량 감지 및 블루투스 인증 여부 상태 판별 Logic
  const getStatus = () => {
    if (!isVehicleDetected) {
      if (mockReservation.isReserved) {
        return {
          type: 'RESERVED',
          text: `🟡 [예약 완료] \n${mockReservation.reservedPlate}`,
          color: 'bg-yellow-950 border-yellow-500 text-yellow-300',
          ledBg: 'bg-yellow-500/20'
        };
      }
      return {
        type: 'EMPTY',
        text: `🟢 [예약 가능]\n외부인 주차 가능 구역\n${displaySpotName}\n고객센터\n1588-0000`,
        color: 'bg-emerald-950 border-emerald-500 text-emerald-400',
        ledBg: 'bg-emerald-500/20'
      };
    }

    // 입차 감지 시: 현재 BLE가 연결되어 있거나, 이전에 한 번이라도 인증을 마친 경우 정상 주차로 유지
    if (mockReservation.isReserved && (isBluetoothConnected || isAuthenticatedSession)) {
      return {
        type: 'VALID',
        text: `🔵 [정상 주차] \n${mockReservation.reservedPlate} 전용`,
        color: 'bg-blue-950 border-blue-500 text-blue-400',
        ledBg: 'bg-blue-500/20'
      };
    } else {
      return {
        type: 'ILLEGAL',
        text: `🔴 [알수없음]\n블루투스 미인증 차량\n5분 후 경찰 신고 예정`,
        color: 'bg-red-950 border-red-500 text-red-500 animate-pulse',
        ledBg: 'bg-red-500/20'
      };
    }
  };

  const currentStatus = getStatus();

  // 불법 주차 시 버저 및 타이머 카운트다운 (5분 = 300초)
  useEffect(() => {
    let timerInterval = null;

    if (currentStatus.type === 'ILLEGAL') {
      startBuzzer();
      timerInterval = setInterval(() => {
        setIllegalSeconds((prev) => {
          const nextSec = prev + 1;
          if (nextSec >= 300 && !hasClosedPoliceModal) {
            setShowPoliceModal(true);
          }
          return nextSec;
        });
      }, 1000);
    } else {
      stopBuzzer();
      setIllegalSeconds(0);
      setShowPoliceModal(false);
      setHasClosedPoliceModal(false);
    }

    return () => {
      stopBuzzer();
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [currentStatus.type, hasClosedPoliceModal]);

  // 모달 닫기 핸들러
  const handleClosePoliceModal = () => {
    setShowPoliceModal(false);
    setHasClosedPoliceModal(true);
  };

  // 시연용 5분 강제 패스 기능
  const handleTrigger5MinPass = () => {
    setIllegalSeconds(300);
    if (!hasClosedPoliceModal) {
      setShowPoliceModal(true);
    }
  };

  // 타이머 MM:SS 포맷팅
  const formatTimer = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-md mx-auto p-4 bg-gray-950 text-white rounded-2xl border border-gray-800 shadow-2xl font-mono relative">
      {/* 상단 IoT 장비 헤더 */}
      <div className="flex justify-between items-center pb-3 mb-4 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500 animate-ping" />
          {/* 💡 동적 터미널 명칭 적용 */}
          <span className="text-xs font-bold text-gray-400">{displayTerminalName}</span>
        </div>
        <div className="flex items-center gap-2 text-xs bg-gray-900 px-2 py-1 rounded">
          {isBuzzerActive ? (
            <span className="text-red-400 flex items-center gap-1 font-bold">
              <Volume2 className="w-4 h-4 animate-bounce" /> BUZZER ON
            </span>
          ) : (
            <span className="text-gray-500 flex items-center gap-1">
              <VolumeX className="w-4 h-4" /> BUZZER OFF
            </span>
          )}
        </div>
      </div>

      {/* 1. 상시 전광판 LED 디스플레이 (출력부) */}
      <div className="mb-4">
        <label className="text-xs text-gray-400 mb-1 block">LED Display Board</label>
        <div className={`p-5 rounded-xl border-2 flex flex-col items-center justify-center min-h-[120px] text-center transition-all duration-300 ${currentStatus.color} ${currentStatus.ledBg}`}>
          <div className="text-xl font-black tracking-wider whitespace-pre-line text-center drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">
            {currentStatus.text}
          </div>
          {currentStatus.type === 'VALID' && (
            <div className="text-xs mt-2 opacity-80 text-blue-300">
              예약자: [{mockReservation.userName}] 블루투스 인증 완료 ({mockReservation.timeSlot})
            </div>
          )}
          {currentStatus.type === 'RESERVED' && (
            <div className="text-xs mt-2 text-yellow-300">
              예약자: {mockReservation.userName} ({mockReservation.timeSlot})
              <br />
              차량 입차 대기 중
            </div>
          )}
          {currentStatus.type === 'ILLEGAL' && (
            <div className="text-xs mt-2 text-red-300 font-bold flex items-center gap-1">
              <ShieldAlert className="w-4 h-4" /> 블루투스 미연결 (알 수 없음). 즉시 퇴거 요청.
            </div>
          )}
        </div>
      </div>

      {/* 💥 불법주차 발생 시 실시간 타이머 UI 현황판 */}
      {currentStatus.type === 'ILLEGAL' && (
        <div className="mb-4 p-3 bg-red-950/80 border-2 border-red-600 rounded-xl space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-red-300 flex items-center gap-1">
              <Clock className="w-4 h-4 text-red-400 animate-spin" /> 무단주차 감지 타이머
            </span>
            <span className="text-lg font-black text-red-400 tracking-wider">
              {formatTimer(illegalSeconds)} / 05:00
            </span>
          </div>
          
          <div className="w-full bg-gray-900 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-red-500 h-full transition-all duration-1000"
              style={{ width: `${Math.min((illegalSeconds / 300) * 100, 100)}%` }}
            />
          </div>

          <div className="flex justify-between items-center text-[11px] text-red-200 pt-1">
            <span>5분 경과 시 112 자동 긴급신고</span>
            <button
              onClick={handleTrigger5MinPass}
              className="px-2 py-1 bg-red-700 hover:bg-red-600 text-white font-bold rounded flex items-center gap-1 shadow transition-colors"
            >
              <Zap className="w-3 h-3 text-yellow-300" /> 시연용: 5분 경과
            </button>
          </div>
        </div>
      )}

      {/* 2. 가상 하드웨어 제어 패널 (입력부 시뮬레이션) */}
      <div className="space-y-4 bg-gray-900 p-4 rounded-xl border border-gray-800">
        <div className="text-xs font-bold text-gray-400 border-b border-gray-800 pb-2 flex items-center gap-1">
          <Car className="w-4 h-4" /> Hardware Input Controls (시뮬레이터)
        </div>

        {/* 초음파 센서 감지 토글 */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">초음파 센서 감지</span>
          <button
            onClick={() => setIsVehicleDetected(!isVehicleDetected)}
            className={`px-4 py-2 rounded-lg font-bold text-xs transition-colors ${
              isVehicleDetected ? 'bg-red-600 text-white' : 'bg-gray-700 text-gray-300'
            }`}
          >
            {isVehicleDetected ? '차량 감지 됨 (입차)' : '감지 없음 (빈 주차면)'}
          </button>
        </div>

        {/* 블루투스(BLE) 연동 토글 */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-sm text-gray-300 flex items-center gap-1">
            <Bluetooth className="w-4 h-4 text-blue-400" /> 예약자 휴대폰 블루투스
          </span>
          <button
            onClick={() => setIsBluetoothConnected(!isBluetoothConnected)}
            className={`px-4 py-2 rounded-lg font-bold text-xs transition-colors ${
              isBluetoothConnected ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300'
            }`}
          >
            {isBluetoothConnected ? '블루투스 연결됨' : '미연결 (알 수 없음)'}
          </button>
        </div>

        {/* 서버 예약 정보 확인 */}
        <div className="text-xs bg-gray-950 p-3 rounded-lg border border-gray-800 space-y-1">
          <div className="text-gray-500 font-bold flex justify-between items-center">
            <span>📡 서버 동기화 예약 정보</span>
            {isAuthenticatedSession && (
              <span className="text-[10px] text-blue-400 bg-blue-950 px-1.5 py-0.5 rounded border border-blue-800">
                인증 세션 유지 중
              </span>
            )}
          </div>
          <div className="flex justify-between text-gray-400">
            <span>예약 차량번호:</span>
            <span className="text-white font-bold">{mockReservation.reservedPlate}</span>
          </div>
          <div className="flex justify-between text-gray-400">
            <span>예약자명:</span>
            <span className="text-white font-bold">{mockReservation.userName}</span>
          </div>
          <div className="flex justify-between text-gray-400">
            <span>예약 상태:</span>
            <span className={mockReservation.isReserved ? 'text-green-400' : 'text-gray-400'}>
              {mockReservation.isReserved ? '예약 확정' : '미예약'}
            </span>
          </div>
        </div>
      </div>

      {/* 🚨 112 자동 경찰 신고 모달 팝업 */}
      {showPoliceModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gray-900 border-2 border-red-500 rounded-3xl p-6 max-w-sm w-full text-left space-y-4 shadow-2xl relative animate-pulse">
            
            <button 
              onClick={handleClosePoliceModal}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 border-b border-gray-800 pb-3">
              <div className="p-3 bg-red-600 text-white rounded-2xl">
                <PhoneCall className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs text-red-400 font-bold uppercase tracking-wider">112 긴급 신고 자동 접수</div>
                <div className="text-base font-black text-white">경찰청 관제센터 자동 전송 완료</div>
              </div>
            </div>

            <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 space-y-2 text-xs">
              <div className="text-gray-400 font-bold border-b border-gray-800 pb-1">전송된 신고 데이터 전문</div>
              <p className="text-red-300 font-medium leading-relaxed">
                "현재 <span className="text-yellow-300 font-bold underline">{parkingAddress}</span>에 외부차량 출입금지 구역 무단 주차를 했습니다. 주거침입에 해당하니 출동 및 차주 신원 확인/퇴거 조치를 부탁드리겠습니다."
              </p>
            </div>

            <div className="space-y-1.5 text-[11px] text-gray-400 bg-gray-950/50 p-3 rounded-lg">
              <div className="flex justify-between">
                <span>인증 상태:</span>
                <span className="text-red-400 font-bold">블루투스 미인증 (알 수 없음)</span>
              </div>
              <div className="flex justify-between">
                <span>감지 누적 시간:</span>
                <span className="text-white font-bold">{formatTimer(illegalSeconds)} 경과</span>
              </div>
              <div className="flex justify-between">
                <span>상태 정보:</span>
                <span className="text-emerald-400 font-bold">초음파 감지 + BLE 미연결 전송 완료</span>
              </div>
            </div>

            <button
              onClick={handleClosePoliceModal}
              className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs shadow-lg transition-colors"
            >
              신고 수신 상태 확인 및 닫기
            </button>
          </div>
        </div>
      )}

    </div>
  );
}