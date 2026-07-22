import React, { useState, useEffect } from 'react';
import { 
  Navigation, MapPin, Clock, CreditCard, Car, Settings, 
  Phone, ShieldCheck, TrendingUp, ChevronRight, Sparkles, UserCheck, 
  CheckCircle2, Plus, Minus, AlertTriangle
} from 'lucide-react';
import InteractiveMap from './InteractiveMap';
import IoTSimulator from './IoTSimulator';

// 🌟 로고 및 텍스트 이미지 임포트
import logoImg from './Logo.png';
import textImg from './Text.png';

export default function App() {
  const [activeTab, setActiveTab] = useState('user'); // 'user' | 'provider' | 'iot'

  // 추천 기준 선택 상태 ('distance' | 'price' | 'comprehensive')
  const [recommendCriterion, setRecommendCriterion] = useState('comprehensive');

  // 1. 실시간 현재 시간 관리
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 이동 소요 시간 (분)
  const travelTimeMinutes = 12;

  // 시간 포맷팅 헬퍼 함수
  const formatHHMM = (date) => {
    if (!(date instanceof Date) || isNaN(date)) return '00:00';
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  };

  const formatHHMMSS = (date) => {
    if (!(date instanceof Date) || isNaN(date)) return '00:00:00';
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  // 2. 예상 도착시간 및 10분 단위 과반수 기준 반올림 예약 시작시간 계산
  const getReservationStartTime = (now, travelMinutes) => {
    const eta = new Date(now.getTime() + travelMinutes * 60 * 1000);
    const mins = eta.getMinutes();
    const remainder = mins % 10;
    const diffMins = remainder < 5 ? -remainder : 10 - remainder;
    
    const startTime = new Date(eta.getTime() + diffMins * 60 * 1000);
    startTime.setSeconds(0, 0);
    return { eta, startTime };
  };

  const { eta: etaTime, startTime: reservationStartTime } = getReservationStartTime(currentTime, travelTimeMinutes);
  const baseStartTimeStr = formatHHMM(reservationStartTime);

  const [userProfile, setUserProfile] = useState({
    name: '박훈희',
    phone: '010-1234-5678',
    carPlate: '171허 2251'
  });

  const [parkingLotConfig, setParkingLotConfig] = useState({
    name: '제주시 서사로 주택가 공유주차면 #A-102',
    address: '제주특별자치도 제주시 서사로 9',
    hourlyRate: 3600, // 2000원 ~ 6000원 제한
    maxParkingMinutes: 180, // 최소 60분(1시간) ~ 최대 300분(5시간), 10분 단위
    operatingHours: '08:00 ~ 22:00',
    todayEarnings: 16000
  });

  // 예약 상태 (후속 예약 여부 및 이용 분 수 추가)
  const [reservation, setReservation] = useState({
    isReserved: false,
    reservedPlate: '',
    userName: '',
    timeSlot: '',
    reservedLot: null,
    hasFollowingReservation: false,
    durationMinutes: 30
  });

  // 제공자가 운영 시간 변경 시 기존 예약과 충돌하는지 검사하는 로직
  const handleProviderHoursChange = (newHours) => {
    if (reservation.isReserved && reservation.reservedLot?.id === 'A-102') {
      try {
        const [newOpen, newClose] = newHours.split('~').map(s => s.trim());
        const [openH, openM] = newOpen.split(':').map(Number);
        const [closeH, closeM] = newClose.split(':').map(Number);
        const openMins = openH * 60 + openM;
        const closeMins = closeH * 60 + closeM;

        const timeSlotParts = reservation.timeSlot.split('~');
        if (timeSlotParts.length >= 2) {
          const startTimePart = timeSlotParts[0].trim();
          const [resH, resM] = startTimePart.split(':').map(Number);
          const resMins = resH * 60 + resM;

          if (resMins < openMins || resMins > closeMins) {
            alert('⚠️ 변경하려는 운영 시간이 이미 확정된 예약 시간과 겹치거나 포함되지 않습니다. 운영 시간 변경이 거부되었습니다.');
            return;
          }
        }
      } catch (e) {
        console.error(e);
      }
    }

    setParkingLotConfig({ ...parkingLotConfig, operatingHours: newHours });
  };

  // 운영 시간 검증 유틸 함수
  const checkOperatingValidity = (targetTimeStr, hoursStr) => {
    try {
      const [openStr, closeStr] = hoursStr.split('~').map(s => s.trim());
      if (!openStr || !closeStr) return { isValid: true, openStr: '00:00', closeStr: '23:59' };

      const [openH, openM] = openStr.split(':').map(Number);
      const [closeH, closeM] = closeStr.split(':').map(Number);
      const [targetH, targetM] = targetTimeStr.split(':').map(Number);

      const openTotalMins = openH * 60 + openM;
      const closeTotalMins = closeH * 60 + closeM;
      const targetTotalMins = targetH * 60 + targetM;

      const isValid = targetTotalMins >= openTotalMins && targetTotalMins <= closeTotalMins;
      const isBeforeOpen = targetTotalMins < openTotalMins;

      return { isValid, isBeforeOpen, openStr, closeStr };
    } catch (e) {
      return { isValid: true, isBeforeOpen: false, openStr: '08:00', closeStr: '22:00' };
    }
  };

  // 주차장 리스트
  const [parkingLots, setParkingLots] = useState([
    {
      id: 'A-102',
      name: '제주시 서사로 주택가 공유주차면 #A-102',
      type: 'private',
      typeLabel: '사설·주택가 공유',
      address: '제주특별자치도 제주시 서사로 9 (우진해장국 옆)',
      distance: '30m',
      walkTime: '도보 30초',
      totalSpots: 1,
      availableSpots: 1,
      baseRate30: 2000,
      hourlyRate: 3600,
      maxParkingMinutes: 180,
      operatingHours: '08:00 ~ 22:00',
      availableTimeSlots: ['현재 ~ 16:00', '16:00 ~ 18:00', '18:00 ~ 20:00'],
      lat: 33.51165,
      lng: 126.52040
    },
    {
      id: 'B-201',
      name: '서사로 인근 민간 주택가 공유주차면 #B-201',
      type: 'private',
      typeLabel: '사설·주택가 공유',
      address: '제주특별자치도 제주시 서사로 17',
      distance: '120m',
      walkTime: '도보 2분',
      totalSpots: 3,
      availableSpots: 2,
      baseRate30: 2500,
      hourlyRate: 4200,
      maxParkingMinutes: 240,
      operatingHours: '09:00 ~ 18:00',
      availableTimeSlots: ['현재 ~ 15:00', '15:00 ~ 19:00'],
      lat: 33.51230,
      lng: 126.52180
    },
    {
      id: 'C-105',
      name: '삼도동 서사로 골목 민간 공유주차면 #C-105',
      type: 'private',
      typeLabel: '사설·주택가 공유',
      address: '제주특별자치도 제주시 서사로 23',
      distance: '180m',
      walkTime: '도보 2분 30초',
      totalSpots: 1,
      availableSpots: 1,
      baseRate30: 3000,
      hourlyRate: 5400,
      maxParkingMinutes: 120,
      operatingHours: '07:00 ~ 20:00',
      availableTimeSlots: ['현재 ~ 18:00', '18:00 ~ 22:00'],
      lat: 33.51090,
      lng: 126.52250
    },
    {
      id: 'D-302',
      name: '무근성 서사로 빌라 민간 공유주차면 #D-302',
      type: 'private',
      typeLabel: '사설·주택가 공유',
      address: '제주특별자치도 제주시 서사로 5',
      distance: '250m',
      walkTime: '도보 3분 30초',
      totalSpots: 2,
      availableSpots: 1,
      baseRate30: 2200,
      hourlyRate: 4800,
      maxParkingMinutes: 300,
      operatingHours: '10:00 ~ 23:00',
      availableTimeSlots: ['현재 ~ 14:30', '15:00 ~ 21:00'],
      lat: 33.51410,
      lng: 126.51920
    },
    {
      id: 'E-108',
      name: '서사로 상가 민간 공유주차면 #E-108',
      type: 'private',
      typeLabel: '사설·주택가 공유',
      address: '제주특별자치도 제주시 서사로 31',
      distance: '310m',
      walkTime: '도보 4분',
      totalSpots: 1,
      availableSpots: 1,
      baseRate30: 2000,
      hourlyRate: 3800,
      maxParkingMinutes: 180,
      operatingHours: '08:00 ~ 21:00',
      availableTimeSlots: ['현재 ~ 17:00', '17:00 ~ 21:00'],
      lat: 33.51380,
      lng: 126.52510
    },
    {
      id: 'PUB-1',
      name: '병문천 공영주차장',
      type: 'public',
      typeLabel: '지자체 공영',
      address: '제주특별자치도 제주시 서사로 39',
      distance: '210m',
      walkTime: '도보 3분',
      totalSpots: 80,
      availableSpots: 14,
      baseRate30: 1000,
      hourlyRate: 2400,
      operatingHours: '24시간 운영',
      availableTimeSlots: ['24시간 운영 (입차 순)'],
      lat: 33.51010,
      lng: 126.51810
    },
    {
      id: 'PUB-2',
      name: '관덕정 공영주차장',
      type: 'public',
      typeLabel: '지자체 공영',
      address: '제주특별자치도 제주시 관덕로 25',
      distance: '350m',
      walkTime: '도보 5분',
      totalSpots: 45,
      availableSpots: 3,
      baseRate30: 1500,
      hourlyRate: 3000,
      availableTimeSlots: ['24시간 운영 (입차 순)'],
      lat: 33.51310,
      lng: 126.52350
    },
    {
      id: 'PUB-3',
      name: '탑동 해안공영주차장',
      type: 'public',
      typeLabel: '지자체 공영',
      address: '제주특별자치도 제주시 탑동로 20',
      distance: '420m',
      walkTime: '도보 6분',
      totalSpots: 120,
      availableSpots: 28,
      baseRate30: 1000,
      hourlyRate: 2000,
      availableTimeSlots: ['24시간 운영 (입차 순)'],
      lat: 33.51620,
      lng: 126.52210
    }
  ]);

  // 제공자 설정 실시간 연동
  useEffect(() => {
    setParkingLots(prevLots =>
      prevLots.map(lot =>
        lot.id === 'A-102' 
          ? { 
              ...lot, 
              operatingHours: parkingLotConfig.operatingHours,
              hourlyRate: parkingLotConfig.hourlyRate,
              maxParkingMinutes: parkingLotConfig.maxParkingMinutes
            } 
          : lot
      )
    );
  }, [parkingLotConfig.operatingHours, parkingLotConfig.hourlyRate, parkingLotConfig.maxParkingMinutes]);

  // 주차장별 개별 유효성 및 예약 시작 시간 산출 헬퍼 함수
  const getLotReservationDetails = (lot) => {
    if (lot.type === 'public') {
      return {
        isValid: true,
        effectiveStartTimeStr: baseStartTimeStr,
        isAdjusted: false
      };
    }

    const opCheck = checkOperatingValidity(baseStartTimeStr, lot.operatingHours);
    if (opCheck.isValid) {
      return {
        isValid: true,
        effectiveStartTimeStr: baseStartTimeStr,
        isAdjusted: false
      };
    } else if (opCheck.isBeforeOpen) {
      return {
        isValid: true,
        effectiveStartTimeStr: opCheck.openStr,
        isAdjusted: true
      };
    } else {
      return {
        isValid: false,
        effectiveStartTimeStr: baseStartTimeStr,
        isAdjusted: false
      };
    }
  };

  // 시간 문자열을 분으로 변환하는 헬퍼
  const timeToMins = (timeStr) => {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const minsToTime = (totalMins) => {
    const h = Math.floor(totalMins / 60) % 24;
    const m = totalMins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  // 🔥 추천 기준별 우선순위 정렬 로직 적용
  const recommendedLotId = (() => {
    const validLots = parkingLots.map(lot => {
      const details = getLotReservationDetails(lot);
      return { lot, details };
    }).filter(item => item.details.isValid && item.lot.availableSpots > 0);

    if (validLots.length === 0) return parkingLots[0].id;

    const targetBaseMins = timeToMins(baseStartTimeStr);

    validLots.sort((a, b) => {
      const lotA = a.lot;
      const lotB = b.lot;

      const distA = parseInt(lotA.distance) || 0;
      const distB = parseInt(lotB.distance) || 0;
      const priceA = lotA.hourlyRate || 3000;
      const priceB = lotB.hourlyRate || 3000;
      const spotsA = lotA.availableSpots || 0;
      const spotsB = lotB.availableSpots || 0;

      const timeMinsA = lotA.type === 'public' ? targetBaseMins : timeToMins(a.details.effectiveStartTimeStr);
      const timeMinsB = lotB.type === 'public' ? targetBaseMins : timeToMins(b.details.effectiveStartTimeStr);
      const timeDiffA = Math.abs(timeMinsA - targetBaseMins);
      const timeDiffB = Math.abs(timeMinsB - targetBaseMins);

      // 공영주차장 잔여 대수 가산점 (잔여 대수가 많을수록 우선 순위 높음 -> 음수 보정)
      const publicSpotBonusA = lotA.type === 'public' ? -spotsA * 10 : 0;
      const publicSpotBonusB = lotB.type === 'public' ? -spotsB * 10 : 0;

      if (recommendCriterion === 'distance') {
        // 거리 우선: 거리 > 시간 > 요금 > 남은 주차대수(공영만)
        if (distA !== distB) return distA - distB;
        if (timeDiffA !== timeDiffB) return timeDiffA - timeDiffB;
        if (priceA !== priceB) return priceA - priceB;
        return publicSpotBonusA - publicSpotBonusB;
      } else if (recommendCriterion === 'price') {
        // 가격 우선: 가격 > 시간 > 거리 > 남은 주차대수(공영만)
        if (priceA !== priceB) return priceA - priceB;
        if (timeDiffA !== timeDiffB) return timeDiffA - timeDiffB;
        if (distA !== distB) return distA - distB;
        return publicSpotBonusA - publicSpotBonusB;
      } else {
        // 종합 추천: 시간 > 거리와 요금 균등(50:50) > 남은 주차대수(공영만)
        if (timeDiffA !== timeDiffB) return timeDiffA - timeDiffB;

        const maxDist = 500;
        const maxPrice = 6000;
        const scoreA = (distA / maxDist) * 0.5 + (priceA / maxPrice) * 0.5;
        const scoreB = (distB / maxDist) * 0.5 + (priceB / maxPrice) * 0.5;

        if (Math.abs(scoreA - scoreB) > 0.001) return scoreA - scoreB;

        return publicSpotBonusA - publicSpotBonusB;
      }
    });

    return validLots[0].lot.id;
  })();

  // 🔥 초기 로딩 시 recommendedLotId를 정확히 반영하여 선택되도록 수정
  const [selectedLot, setSelectedLot] = useState(() => {
    const initialTarget = parkingLots.find(lot => lot.id === recommendedLotId);
    return initialTarget || parkingLots[0];
  });
  
  // 10분 단위 선택 (기본 30분)
  const [selectedMinutes, setSelectedMinutes] = useState(30);

  // 운전자가 선택한 주차장의 최대 주차 가능 시간 제한 적용
  const maxAllowedMins = selectedLot?.type === 'private' ? (selectedLot.maxParkingMinutes || 180) : 1440;

  useEffect(() => {
    if (selectedMinutes > maxAllowedMins) {
      setSelectedMinutes(maxAllowedMins);
    }
  }, [selectedLot, maxAllowedMins]);

  // 추천 주차장이나 추천 기준 변경 시 자동 선택 동기화
  useEffect(() => {
    const targetLot = parkingLots.find(lot => lot.id === recommendedLotId);
    if (targetLot) {
      setSelectedLot(targetLot);
    }
  }, [recommendCriterion, recommendedLotId, parkingLots]);

  // 안전한 주차장 선택 핸들러
  const handleSelectLot = (targetLot) => {
    if (!targetLot || typeof targetLot !== 'object' || !targetLot.id) {
      return; 
    }
    setSelectedLot(targetLot);
  };

  const [showArsModal, setShowArsModal] = useState(false);

  const selectedLotDetails = getLotReservationDetails(selectedLot);
  const startTimeStr = selectedLotDetails.effectiveStartTimeStr;

  // 안전한 요금 계산 로직
  const calculateFee = (lot, minutes) => {
    if (!lot || typeof lot !== 'object' || typeof lot.baseRate30 !== 'number') {
      return 0;
    }
    if (minutes <= 20) return 0;
    const baseFee = lot.baseRate30 || 2000;
    if (minutes <= 30) return baseFee;

    const extraMinutes = minutes - 30;
    const extraTenMins = Math.ceil(extraMinutes / 10);
    const ratePer10Min = (lot.hourlyRate || 3600) / 6;

    return baseFee + Math.round(extraTenMins * ratePer10Min);
  };

  // 시간 포맷팅 함수
  const formatMinutesText = (mins) => {
    if (mins < 60) return `${mins}분`;
    const hours = Math.floor(mins / 60);
    const remainderMins = mins % 60;
    return remainderMins === 0 ? `${hours}시간` : `${hours}시간 ${remainderMins}분`;
  };

  // 주차장 목록 텍스트 변환
  const formatSlotText = (lot, slotStr) => {
    if (!slotStr) return '';
    const details = getLotReservationDetails(lot);
    if (details.isAdjusted) {
      return slotStr.replace('현재', `${details.effectiveStartTimeStr} (오픈시작) 부터`);
    }
    return slotStr.replace('현재', `${baseStartTimeStr} 부터`);
  };

  const handleBooking = () => {
    if (!selectedLot || selectedLot.type === 'public') {
      alert('공영주차장은 사전 예약을 지원하지 않습니다. 현장 선착순으로 이용해주세요.');
      return;
    }

    if (!selectedLotDetails.isValid) {
      alert(`선택하신 주차장의 유휴 운영 시간(${selectedLot.operatingHours}) 외의 시간에는 예약할 수 없습니다.`);
      return;
    }

    if (selectedMinutes > maxAllowedMins) {
      alert(`이 주차장의 최대 주차 가능 시간은 ${formatMinutesText(maxAllowedMins)}입니다.`);
      return;
    }

    const calculatedFee = calculateFee(selectedLot, selectedMinutes);
    const durationText = formatMinutesText(selectedMinutes);

    const [startH, startM] = startTimeStr.split(':').map(Number);
    const actualStartDateTime = new Date(reservationStartTime);
    actualStartDateTime.setHours(startH, startM, 0, 0);

    const endTime = new Date(actualStartDateTime.getTime() + selectedMinutes * 60 * 1000);
    const endTimeStr = formatHHMM(endTime);
    const slotText = `${startTimeStr} ~ ${endTimeStr} (${durationText})`;

    // 🔥 예약을 할 때 뒤에 예약이 있을지 없을지 랜덤으로 결정 (50% 확률)
    const hasFollowing = Math.random() < 0.5;

    setReservation({
      isReserved: true,
      reservedPlate: userProfile.carPlate,
      userName: userProfile.name,
      timeSlot: slotText,
      reservedLot: selectedLot,
      hasFollowingReservation: hasFollowing,
      durationMinutes: selectedMinutes
    });

    const feeMsg = calculatedFee === 0 ? '회차 무료(0원)' : `${calculatedFee.toLocaleString()}원`;
    alert(`🎉 [${selectedLot.name}] 예약이 확정되었습니다!\n예약 시작시간: ${startTimeStr} ~ ${endTimeStr} (${feeMsg})\nT map 으로 길안내를 시작합니다.`);
  };

  // 🔥 예약 연장 핸들러 (뒤에 대기 예약이 없을 때만 가능)
  const handleExtendBooking = () => {
    if (reservation.hasFollowingReservation) {
      alert('⚠️ 예약 종료 시점 뒤에 대기 중인 다른 예약자가 존재하여 예약을 연장할 수 없습니다.');
      return;
    }

    const lot = reservation.reservedLot;
    const maxMins = lot?.type === 'private' ? (lot.maxParkingMinutes || 180) : 1440;
    const currentDuration = reservation.durationMinutes || 30;
    const newDuration = currentDuration + 30;

    if (newDuration > maxMins) {
      alert(`⚠️ 이 주차장의 최대 주차 가능 시간(${formatMinutesText(maxMins)})을 초과하여 연장할 수 없습니다.`);
      return;
    }

    const timeSlotParts = reservation.timeSlot.split('~');
    const startTimePart = timeSlotParts[0].trim();
    const [startH, startM] = startTimePart.split(':').map(Number);
    const actualStartDateTime = new Date(reservationStartTime);
    actualStartDateTime.setHours(startH, startM, 0, 0);

    const newEndTime = new Date(actualStartDateTime.getTime() + newDuration * 60 * 1000);
    const endTimeStr = formatHHMM(newEndTime);
    const newSlotText = `${startTimePart} ~ ${endTimeStr} (${formatMinutesText(newDuration)})`;

    setReservation({
      ...reservation,
      timeSlot: newSlotText,
      durationMinutes: newDuration
    });

    alert(`🎉 예약이 30분 연장되었습니다!\n새로운 이용 구간: ${newSlotText}`);
  };

  const handleCancelBooking = () => {
    setReservation({
      isReserved: false,
      reservedPlate: '',
      userName: '',
      timeSlot: '',
      reservedLot: null,
      hasFollowingReservation: false,
      durationMinutes: 30
    });
  };

  const validPrivateLot = parkingLots.find(lot => lot.type === 'private' && getLotReservationDetails(lot).isValid) || parkingLots[0];
  const currentIotTarget = reservation.isReserved && reservation.reservedLot 
    ? reservation.reservedLot 
    : (selectedLot?.type === 'private' ? selectedLot : validPrivateLot);

  const [currentOpenStr, currentCloseStr] = parkingLotConfig.operatingHours.split('~').map(s => s.trim());
  const providerOpenMins = timeToMins(currentOpenStr || '08:00');
  const providerCloseMins = timeToMins(currentCloseStr || '22:00');

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 font-sans pb-12">
      <header className="sticky top-0 z-50 bg-gray-950/90 backdrop-blur-md border-b border-gray-800 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={logoImg} alt="로고" className="w-8 h-8 rounded-xl object-cover" />
            <img src={textImg} alt="상호명" className="h-4 w-auto object-contain" />
          </div>

          <div className="flex bg-gray-900 p-1 rounded-xl border border-gray-800 text-xs font-medium">
            <button
              onClick={() => setActiveTab('user')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'user' ? 'bg-blue-600 text-white font-bold shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              🚗 운전자
            </button>
            <button
              onClick={() => setActiveTab('provider')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'provider' ? 'bg-indigo-600 text-white font-bold shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              🏠 제공자
            </button>
            <button
              onClick={() => setActiveTab('iot')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'iot' ? 'bg-emerald-600 text-white font-bold shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              📟 현장 IoT
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto p-4">
        {activeTab === 'user' && (
          <div className="space-y-4">
            
            {/* 프로필 카드 및 현재시간 */}
            <div className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700/60 shadow-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">내 프로필 & 차량번호</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs bg-gray-900 text-gray-300 font-mono px-2 py-0.5 rounded-md border border-gray-700 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-blue-400" /> {formatHHMMSS(currentTime)}
                  </span>
                  <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full border border-blue-500/30">
                    인증 완료
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-gray-200">{userProfile.name} 님</div>
                  <div className="text-xs text-gray-400">{userProfile.phone}</div>
                </div>
                <div className="flex items-center gap-2 bg-gray-900 px-3 py-1.5 rounded-xl border border-gray-700">
                  <Car className="w-4 h-4 text-blue-400" />
                  <input
                    type="text"
                    value={userProfile.carPlate}
                    onChange={(e) => setUserProfile({ ...userProfile, carPlate: e.target.value })}
                    className="bg-transparent text-sm font-extrabold text-white w-24 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 목적지 정보 및 이동/도착 예정 시간 계산 카드 */}
            <div className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700/60 shadow-lg space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-blue-400 font-bold">
                  <Navigation className="w-4 h-4" /> 목적지 기반 주차장 자동 추천
                </div>
                <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                  실시간 연동됨
                </span>
              </div>
              
              <div className="text-base font-extrabold text-white">📍 우진해장국 (제주 제주시 서사로 11)</div>
              
              <div className="pt-2 border-t border-gray-700/50 text-xs space-y-1.5">
                <div className="flex items-center justify-between text-gray-300">
                  <span className="flex items-center gap-1 text-gray-400">
                    <MapPin className="w-3.5 h-3.5 text-red-400" /> 차량 이동 소요시간:
                  </span>
                  <span className="text-amber-400 font-bold">약 {travelTimeMinutes}분 소요</span>
                </div>
                <div className="flex items-center justify-between bg-gray-900/90 p-2.5 rounded-xl border border-gray-700">
                  <span className="text-gray-400">예상 도착 시간 (ETA):</span>
                  <span className="font-mono text-gray-200 font-bold">{formatHHMM(etaTime)}</span>
                </div>
                <div className="flex items-center justify-between bg-blue-950/60 p-2.5 rounded-xl border border-blue-500/40">
                  <span className="text-blue-300 font-bold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" /> 예약 기준 시작 시간:
                  </span>
                  <span className="font-mono text-emerald-400 font-extrabold text-sm">{startTimeStr} 부터</span>
                </div>
              </div>
            </div>

            {/* 지도 컴포넌트 */}
            <InteractiveMap
              key="driver-map"
              parkingLots={parkingLots}
              selectedLot={selectedLot}
              onSelectLot={handleSelectLot}
            />

            {/* 주차장 리스트 */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-gray-300 flex items-center justify-between px-1">
                <span>우진해장국 주변 주차장 목록 ({parkingLots.length}곳)</span>
                <span className="text-gray-500 text-[11px]">최적 추천 자동 선택됨</span>
              </div>

              {/* 추천 기준 선택 탭 UI */}
              <div className="bg-gray-800/90 p-2 rounded-xl border border-gray-700 flex items-center justify-between text-xs overflow-x-auto">
                <span className="text-gray-400 font-bold ml-1 shrink-0">추천 기준:</span>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => setRecommendCriterion('distance')}
                    className={`px-3 py-1 rounded-lg font-bold transition-all ${
                      recommendCriterion === 'distance' 
                        ? 'bg-blue-600 text-white shadow' 
                        : 'bg-gray-900 text-gray-400 hover:text-white'
                    }`}
                  >
                    거리 우선
                  </button>
                  <button
                    onClick={() => setRecommendCriterion('price')}
                    className={`px-3 py-1 rounded-lg font-bold transition-all ${
                      recommendCriterion === 'price' 
                        ? 'bg-blue-600 text-white shadow' 
                        : 'bg-gray-900 text-gray-400 hover:text-white'
                    }`}
                  >
                    가격 우선
                  </button>
                  <button
                    onClick={() => setRecommendCriterion('comprehensive')}
                    className={`px-3 py-1 rounded-lg font-bold transition-all ${
                      recommendCriterion === 'comprehensive' 
                        ? 'bg-blue-600 text-white shadow' 
                        : 'bg-gray-900 text-gray-400 hover:text-white'
                    }`}
                  >
                    종합 추천
                  </button>
                </div>
              </div>

              {parkingLots.map((lot) => {
                const isSelected = selectedLot?.id === lot.id;
                const lotDetails = getLotReservationDetails(lot);
                const isRecommend = lot.id === recommendedLotId;

                return (
                  <div
                    key={lot.id}
                    onClick={() => handleSelectLot(lot)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-950/70 border-blue-500 shadow-xl ring-1 ring-blue-500/50'
                        : 'bg-gray-800/80 border-gray-700/60 hover:border-gray-600'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          lot.type === 'private' 
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' 
                            : 'bg-green-500/20 text-green-300 border border-green-500/30'
                        }`}>
                          {lot.typeLabel}
                        </span>
                        {isRecommend && lotDetails.isValid && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                            <Sparkles className="w-3 h-3" /> 최적 추천
                          </span>
                        )}
                        {!lotDetails.isValid && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">
                            운영 마감 (예약 불가)
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-amber-400">
                          최초 30분 {(lot.baseRate30 || 0).toLocaleString()}원
                        </div>
                        <div className="text-[10px] text-gray-400">
                          시간당 {(lot.hourlyRate || 0).toLocaleString()}원 ({lot.operatingHours})
                        </div>
                      </div>
                    </div>

                    <div className="text-sm font-bold text-white mb-1 flex items-center justify-between">
                      <span>{lot.name}</span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-400" />}
                    </div>
                    <div className="text-xs text-gray-400 mb-2 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-red-400" /> {lot.address} (<span className="text-amber-300 font-bold">{lot.walkTime}</span>)
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-700/50 text-xs">
                      <div className="bg-gray-900/80 p-2 rounded-xl border border-gray-800">
                        <div className="text-[10px] text-gray-400">남은 주차 가능 대수</div>
                        <div className={`font-black ${
                          lot.availableSpots > 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}>
                          {lot.availableSpots}대 / <span className="text-gray-500 text-[11px] font-normal">총 {lot.totalSpots}대</span>
                        </div>
                      </div>

                      <div className="bg-gray-900/80 p-2 rounded-xl border border-gray-800">
                        <div className="text-[10px] text-gray-400">
                          {lot.type === 'private' ? '도착시점 가능 시간' : '운영 방식'}
                        </div>
                        <div className={`font-bold text-[11px] truncate ${lotDetails.isValid ? 'text-blue-300' : 'text-red-400'}`}>
                          {lot.type === 'private' 
                            ? formatSlotText(lot, lot?.availableTimeSlots?.[0]) 
                            : lot?.availableTimeSlots?.[0]}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 결제 및 예약 선택 영역 */}
            <div className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700/60 shadow-lg space-y-4">
              <div className="flex justify-between items-center border-b border-gray-700 pb-2">
                <span className="text-xs text-gray-300 font-bold flex items-center gap-1">
                  <Clock className="w-4 h-4 text-amber-400" /> 선택된 곳: <span className="text-white">{selectedLot?.name || '주차장을 선택해 주세요'}</span>
                </span>
              </div>

              {selectedLot?.type === 'public' ? (
                <div className="p-4 bg-gray-900/90 rounded-xl border border-amber-500/40 space-y-3 text-center">
                  <div className="text-xs font-bold text-amber-400 flex items-center justify-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> 지자체 공영주차장 이용 안내
                  </div>
                  <div className="text-xs text-gray-300 leading-relaxed">
                    공영주차장은 현장 선착순 입차로 운영되며 <br />
                    <span className="text-emerald-400 font-bold">ARS 사전 예약을 지원하지 않습니다.</span><br />
                    현장에 도착하신 순서대로 입차해주시기 바랍니다.
                  </div>
                  <button
                    onClick={() => alert(`🧭 [${selectedLot.name}] T map 경로 안내를 시작합니다. 지도를 참고하여 현장 선착순으로 입차해 주세요.`)}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl text-sm shadow-xl shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Navigation className="w-4 h-4" /> T map 공영주차장 경로 설정 및 길안내 시작
                  </button>
                </div>
              ) : (
                <>
                  {!selectedLotDetails.isValid && (
                    <div className="p-3 bg-red-950/80 border border-red-500/50 rounded-xl text-xs text-red-300 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>이 주차장의 유휴 운영 시간(<strong>{selectedLot?.operatingHours}</strong>)을 초과하여 예약할 수 없습니다.</span>
                    </div>
                  )}

                  {selectedLotDetails.isAdjusted && (
                    <div className="p-3 bg-blue-950/80 border border-blue-500/50 rounded-xl text-xs text-blue-300 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0 text-blue-400" />
                      <span>도착 시간이 오픈 시간보다 일러, 예약 시작 시간이 오픈 첫 시간인 <strong>{startTimeStr}</strong>으로 자동 조정되었습니다.</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between bg-gray-900 p-2 rounded-xl border border-gray-700">
                      <button
                        onClick={() => setSelectedMinutes((prev) => Math.max(10, prev - 10))}
                        className="w-10 h-10 bg-gray-800 hover:bg-gray-700 active:bg-gray-600 text-white font-bold rounded-lg flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <div className="text-center">
                        <div className="text-base font-extrabold text-white">
                          {formatMinutesText(selectedMinutes)} 이용
                        </div>
                        {selectedMinutes <= 20 ? (
                          <span className="text-[10px] font-extrabold text-emerald-400">
                            ✨ 20분 이내 회차 무료
                          </span>
                        ) : selectedMinutes <= 30 ? (
                          <span className="text-[10px] text-amber-300 font-bold">
                            최초 30분 기본 요금 ({(selectedLot?.baseRate30 || 2000).toLocaleString()}원)
                          </span>
                        ) : (
                          <span className="text-[10px] text-gray-400">
                            30분 초과 10분당 약 {Math.round((selectedLot?.hourlyRate || 3600) / 6).toLocaleString()}원
                          </span>
                        )}
                        <div className="text-[10px] text-indigo-300 mt-0.5">
                          (이 주차장 최대 예약 가능: {formatMinutesText(maxAllowedMins)})
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedMinutes((prev) => Math.min(maxAllowedMins, prev + 10))}
                        className="w-10 h-10 bg-gray-800 hover:bg-gray-700 active:bg-gray-600 text-white font-bold rounded-lg flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {[10, 20, 30, 40, 60, 90, 120, 180, 240, 300].filter(min => min <= maxAllowedMins).map((min) => (
                        <button
                          key={min}
                          onClick={() => setSelectedMinutes(min)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                            selectedMinutes === min
                              ? 'bg-blue-600 text-white shadow border border-blue-400'
                              : 'bg-gray-900 text-gray-400 border border-gray-700 hover:text-white'
                          }`}
                        >
                          {min <= 20 ? `${min}분 (무료)` : min >= 60 ? `${min / 60}시간` : `${min}분`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-gray-900 p-3.5 rounded-xl border border-gray-700/80 flex items-center justify-between">
                    <div className="text-xs text-gray-400 flex items-center gap-1">
                      <span>예상 결제 금액</span>
                      {selectedMinutes <= 20 && (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-bold px-1.5 py-0.5 rounded">
                          회차 혜택 적용
                        </span>
                      )}
                    </div>
                    <div className="text-lg font-black text-amber-400">
                      {calculateFee(selectedLot, selectedMinutes).toLocaleString()} 원
                    </div>
                  </div>

                  {reservation.isReserved ? (
                    <div className="space-y-2">
                      <div className="p-3 bg-blue-950/80 border border-blue-500/50 rounded-xl text-xs text-blue-200 flex items-center justify-between">
                        <div>
                          <div className="font-bold">현재 예약 완료됨 [{reservation.reservedLot?.name}]</div>
                          <div>이용 구간: <span className="text-emerald-400 font-mono font-bold">{reservation.timeSlot}</span></div>
                          <div>차량: {reservation.reservedPlate}</div>
                          <div className="mt-1 text-[11px] font-bold">
                            {reservation.hasFollowingReservation ? (
                              <span className="text-red-400">🔒 뒤에 대기 중인 예약 있음 (연장 불가)</span>
                            ) : (
                              <span className="text-emerald-400">✨ 뒤에 예약 없음 (연장 가능)</span>
                            )}
                          </div>
                        </div>
                        <span className="bg-blue-600 text-white font-bold px-2 py-1 rounded text-[10px]">
                          IoT 동기화 중
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={handleExtendBooking}
                          className={`flex-1 py-2.5 font-bold rounded-xl text-xs transition-all ${
                            reservation.hasFollowingReservation
                              ? 'bg-gray-800 text-gray-500 border border-gray-700 cursor-not-allowed'
                              : 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-700/20 cursor-pointer'
                          }`}
                        >
                          ⏱️ 예약 연장하기 (+30분)
                        </button>
                        <button
                          onClick={handleCancelBooking}
                          className="py-2.5 px-4 bg-red-900/40 hover:bg-red-900/60 border border-red-700/50 text-red-300 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                        >
                          예약 취소
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      disabled={!selectedLotDetails.isValid || selectedMinutes > maxAllowedMins}
                      onClick={handleBooking}
                      className={`w-full py-3.5 font-black rounded-xl text-sm shadow-xl transition-all flex items-center justify-center gap-2 ${
                        selectedLotDetails.isValid && selectedMinutes <= maxAllowedMins
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-600/25 cursor-pointer' 
                          : 'bg-gray-800 text-gray-500 border border-gray-700 cursor-not-allowed shadow-none'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      {selectedLotDetails.isValid 
                        ? (selectedMinutes <= 20 
                            ? `${startTimeStr} 부터 ${formatMinutesText(selectedMinutes)} 예약 (회차 무료) & T map` 
                            : `${startTimeStr} 부터 ${formatMinutesText(selectedMinutes)} 예약 결제 & T map`)
                        : '운영 시간 외 예약 불가'}
                    </button>
                  )}
                </>
              )}
            </div>

            {/* ARS 안내 버튼 */}
            <button
              onClick={() => setShowArsModal(true)}
              className="w-full p-3.5 bg-emerald-950/60 border border-emerald-500/40 hover:bg-emerald-900/40 rounded-2xl text-left flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-300">디지털 약자를 위한 ARS 현장 예약</div>
                  <div className="text-[11px] text-gray-400">1588-0000 전화 한 통으로 주차 예약</div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-emerald-400" />
            </button>

          </div>
        )}

        {activeTab === 'provider' && (
          <div className="space-y-4">
            <div className="bg-indigo-950/40 border border-indigo-500/40 p-4 rounded-2xl shadow-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-indigo-300 font-bold flex items-center gap-1">
                  <UserCheck className="w-4 h-4" /> 주차장 소유주 자격 인증
                </span>
                <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-bold border border-indigo-500/30">
                  계약서 서약 완료
                </span>
              </div>
              <div className="text-base font-extrabold text-white">{parkingLotConfig.name}</div>
              <div className="text-xs text-gray-400">{parkingLotConfig.address}</div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700/60">
                <div className="text-xs text-gray-400 mb-1 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> 오늘 발생 누적 수익
                </div>
                <div className="text-xl font-black text-emerald-400">
                  {parkingLotConfig.todayEarnings.toLocaleString()} 원
                </div>
              </div>
              <div className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700/60">
                <div className="text-xs text-gray-400 mb-1 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-400" /> 무단주차 자동 방지
                </div>
                <div className="text-xl font-black text-blue-400">100 % 가동중</div>
              </div>
            </div>

            <div className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700/60 shadow-lg space-y-4">
              <div className="text-xs font-bold text-gray-200 border-b border-gray-700 pb-2 flex items-center gap-1">
                <Settings className="w-4 h-4 text-indigo-400" /> 주차 요금 및 운영 조건 설정
              </div>

              {/* 시간당 기본 요금 슬라이더 다이얼 (2,000원 ~ 6,000원, 500원 단위) */}
              <div className="space-y-3 bg-gray-900 p-3.5 rounded-xl border border-gray-700">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-300 font-bold">시간당 기본 요금 (2,000원 ~ 6,000원)</span>
                  <span className="font-mono text-indigo-400 font-extrabold">{parkingLotConfig.hourlyRate.toLocaleString()} 원</span>
                </div>
                <input
                  type="range"
                  min="2000"
                  max="6000"
                  step="500"
                  value={parkingLotConfig.hourlyRate}
                  onChange={(e) => {
                    setParkingLotConfig({ ...parkingLotConfig, hourlyRate: Number(e.target.value) });
                  }}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>

              {/* 일 최대 주차가능 시간 (최소 1시간(60분) ~ 최대 5시간(300분), 10분 단위 슬라이더) */}
              <div className="space-y-3 bg-gray-900 p-3.5 rounded-xl border border-gray-700">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-300 font-bold">일 최대 주차가능 시간 (1시간 ~ 5시간)</span>
                  <span className="font-mono text-indigo-400 font-extrabold">
                    {Math.floor(parkingLotConfig.maxParkingMinutes / 60)}시간 {parkingLotConfig.maxParkingMinutes % 60 > 0 ? `${parkingLotConfig.maxParkingMinutes % 60}분` : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="300"
                  step="10"
                  value={parkingLotConfig.maxParkingMinutes}
                  onChange={(e) => {
                    setParkingLotConfig({ ...parkingLotConfig, maxParkingMinutes: Number(e.target.value) });
                  }}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>

              {/* 유휴 주차 공간 오픈 시간 (10분 단위 슬라이더 다이얼) */}
              <div className="space-y-3 bg-gray-900 p-3.5 rounded-xl border border-gray-700">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-300 font-bold">유휴 주차 공간 오픈 시간 설정 (10분 단위)</span>
                  <span className="font-mono text-indigo-400 font-extrabold">{parkingLotConfig.operatingHours}</span>
                </div>

                <div className="space-y-2 pt-2 border-t border-gray-800">
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span>오픈 시간 조절</span>
                      <span className="font-mono text-emerald-400 font-bold">{minsToTime(providerOpenMins)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1430"
                      step="10"
                      value={providerOpenMins}
                      onChange={(e) => {
                        const newOpen = Number(e.target.value);
                        if (newOpen < providerCloseMins) {
                          handleProviderHoursChange(`${minsToTime(newOpen)} ~ ${minsToTime(providerCloseMins)}`);
                        }
                      }}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span>마감 시간 조절</span>
                      <span className="font-mono text-indigo-400 font-bold">{minsToTime(providerCloseMins)}</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="1440"
                      step="10"
                      value={providerCloseMins}
                      onChange={(e) => {
                        const newClose = Number(e.target.value);
                        if (newClose > providerOpenMins) {
                          handleProviderHoursChange(`${minsToTime(providerOpenMins)} ~ ${minsToTime(newClose)}`);
                        }
                      }}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'iot' && (
          <div className="space-y-3">
            <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center justify-between">
              <span>연동 현장: <strong className="text-white">{currentIotTarget?.name}</strong></span>
              <span className="font-bold text-emerald-400">ON-LINE</span>
            </div>
            
            <IoTSimulator 
              reservationData={reservation} 
              parkingAddress={`${currentIotTarget?.name} (${currentIotTarget?.address})`}
            />
          </div>
        )}
      </main>

      {/* ARS 안내 모달 */}
      {showArsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-3xl p-6 max-w-xs w-full text-center space-y-4 shadow-2xl">
            {selectedLot?.type === 'public' ? (
              <>
                <div className="w-12 h-12 bg-amber-500/20 text-amber-400 rounded-2xl flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs text-amber-400 font-bold mb-1">공영주차장 이용 안내</div>
                  <div className="text-sm font-black text-white">{selectedLot?.name}</div>
                  <div className="text-xs text-gray-300 mt-3 leading-relaxed">
                    공영주차장은 현장 선착순 입차로 운영되며 <br />
                    <span className="text-amber-400 font-bold">ARS 사전 예약을 지원하지 않습니다.</span><br />
                    현장에 도착하신 순서대로 입차해주시기 바랍니다.
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-2xl flex items-center justify-center mx-auto">
                  <Phone className="w-6 h-6 animate-bounce" />
                </div>
                <div>
                  <div className="text-xs text-emerald-400 font-bold mb-1">디지털 약자 배려 ARS 서비스</div>
                  <div className="text-lg font-black text-white">1588-0000</div>
                  <div className="text-xs text-gray-400 mt-2">
                    단말기 표지판에 적힌 <br />
                    <span className="text-amber-400 font-bold">주차면 ID: {selectedLot?.id}</span> 번을 누르시면 <br />
                    전화 통화로 간편 결제 및 예약이 완료됩니다.
                  </div>
                </div>
              </>
            )}
            <button
              onClick={() => setShowArsModal(false)}
              className="w-full py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold rounded-xl text-xs"
            >
              닫기
            </button>
          </div>
        </div>
      )}

    </div>
  );
}